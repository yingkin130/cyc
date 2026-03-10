/// <reference types="web-bluetooth" />
import { useState, useCallback, useRef } from 'react';

// CSC Spec UUIDs
const CSC_SERVICE_UUID = '00001816-0000-1000-8000-00805f9b34fb';
const CSC_MEASUREMENT_UUID = '00002a5b-0000-1000-8000-00805f9b34fb';

// Constants
const WHEEL_CIRCUMFERENCE_M = 2.105; // 700x25c standard wheel circumference in meters

interface UseCyclingSensorReturn {
    isConnected: boolean;
    speedKmH: number;
    distanceKm: number;
    connect: () => Promise<void>;
    disconnect: () => void;
    error: string | null;
}

export function useCyclingSensor(): UseCyclingSensorReturn {
    const [isConnected, setIsConnected] = useState(false);
    const [speedKmH, setSpeedKmH] = useState(0);
    const [distanceKm, setDistanceKm] = useState(0);
    const [error, setError] = useState<string | null>(null);

    const deviceRef = useRef<BluetoothDevice | null>(null);
    const previousDataRef = useRef({
        wheelRevolutions: 0,
        wheelEventTime: 0,
        initialWheelRevolutions: -1
    });

    const handleCharacteristicValueChanged = useCallback((event: Event) => {
        const characteristic = event.target as BluetoothRemoteGATTCharacteristic;
        const value = characteristic.value;
        if (!value) return;

        // CSC Measurement Flags (1 byte)
        const flags = value.getUint8(0);
        const wheelRevolutionDataPresent = (flags & 0x01) === 0x01;

        if (wheelRevolutionDataPresent) {
            // Wheel revolutions stored in next 4 bytes (Little Endian)
            const cumulativeRevolutions = value.getUint32(1, true);
            // Last wheel event time stored in next 2 bytes (Little Endian, 1/1024s resolution)
            const lastWheelEventTime = value.getUint16(5, true);

            const prev = previousDataRef.current;

            if (prev.initialWheelRevolutions === -1) {
                prev.initialWheelRevolutions = cumulativeRevolutions;
                prev.wheelRevolutions = cumulativeRevolutions;
                prev.wheelEventTime = lastWheelEventTime;
                return;
            }

            // Calculate time diff handling 16-bit wraparound
            let timeDiff = lastWheelEventTime - prev.wheelEventTime;
            if (timeDiff < 0) {
                timeDiff += 65536;
            }

            // Calculate revolution diff handling 32-bit wraparound
            let revDiff = cumulativeRevolutions - prev.wheelRevolutions;
            if (revDiff < 0) {
                revDiff += 4294967296;
            }

            const timeDiffSeconds = timeDiff / 1024;

            if (timeDiffSeconds > 0 && revDiff >= 0) {
                const distanceMeters = revDiff * WHEEL_CIRCUMFERENCE_M;
                const totalDistanceMeters = (cumulativeRevolutions - prev.initialWheelRevolutions) * WHEEL_CIRCUMFERENCE_M;

                // v = d / t (m/s) -> km/h
                const speedKmh = (distanceMeters / timeDiffSeconds) * 3.6;

                setSpeedKmH(speedKmh);
                setDistanceKm(totalDistanceMeters / 1000);
            }

            prev.wheelRevolutions = cumulativeRevolutions;
            prev.wheelEventTime = lastWheelEventTime;
        }
    }, []);

    const disconnect = useCallback(() => {
        if (deviceRef.current && deviceRef.current.gatt?.connected) {
            deviceRef.current.gatt.disconnect();
        }
        setIsConnected(false);
        setSpeedKmH(0);
        previousDataRef.current = { wheelRevolutions: 0, wheelEventTime: 0, initialWheelRevolutions: -1 };
    }, []);

    const connect = useCallback(async () => {
        try {
            setError(null);
            // Type casting for navigator bluetooth which might not be typed in all environments
            const nav = navigator as any;
            if (!nav.bluetooth) {
                throw new Error('Web Bluetooth is not supported in this browser or requires HTTPS.');
            }

            const device = await nav.bluetooth.requestDevice({
                filters: [{ services: [CSC_SERVICE_UUID] }],
            });

            deviceRef.current = device;
            device.addEventListener('gattserverdisconnected', disconnect);

            const server = await device.gatt.connect();
            const service = await server.getPrimaryService(CSC_SERVICE_UUID);
            const characteristic = await service.getCharacteristic(CSC_MEASUREMENT_UUID);

            characteristic.addEventListener('characteristicvaluechanged', handleCharacteristicValueChanged);
            await characteristic.startNotifications();

            setIsConnected(true);
        } catch (err: any) {
            console.error(err);
            setError(err.message || 'Bluetooth connection failed');
            disconnect();
        }
    }, [handleCharacteristicValueChanged, disconnect]);

    return { isConnected, speedKmH, distanceKm, connect, disconnect, error };
}
