/// <reference types="web-bluetooth" />
import { useState, useCallback, useRef, useEffect } from 'react';

// CSC Spec UUIDs
const CSC_SERVICE_UUID = '00001816-0000-1000-8000-00805f9b34fb';
const CSC_MEASUREMENT_UUID = '00002a5b-0000-1000-8000-00805f9b34fb';

// Constants
const WHEEL_CIRCUMFERENCE_M = 2.105; // 700x25c standard wheel circumference in meters
const STALE_DATA_TIMEOUT_MS = 3000; // Reset to 0 if no data for 3 seconds

interface UseCyclingSensorReturn {
    isConnected: boolean;
    speedKmH: number;
    distanceKm: number;
    cadenceRpm: number;
    connect: () => Promise<void>;
    disconnect: () => void;
    error: string | null;
}

export function useCyclingSensor(): UseCyclingSensorReturn {
    const [isConnected, setIsConnected] = useState(false);
    const [speedKmH, setSpeedKmH] = useState(0);
    const [distanceKm, setDistanceKm] = useState(0);
    const [cadenceRpm, setCadenceRpm] = useState(0);
    const [error, setError] = useState<string | null>(null);

    const deviceRef = useRef<BluetoothDevice | null>(null);
    const lastUpdateRef = useRef<number>(Date.now());
    const lastWheelUpdateRef = useRef<number>(Date.now());
    const lastCrankUpdateRef = useRef<number>(Date.now());

    const previousDataRef = useRef({
        wheelRevolutions: 0,
        wheelEventTime: 0,
        initialWheelRevolutions: -1,
        crankRevolutions: 0,
        crankEventTime: 0
    });

    // Watchdog: Force reset to 0 if no data packets arrive at all
    useEffect(() => {
        if (!isConnected) return;

        const interval = setInterval(() => {
            const now = Date.now();

            // If no packets at all for 3 seconds (Watchdog)
            if (now - lastUpdateRef.current > STALE_DATA_TIMEOUT_MS) {
                if (speedKmH !== 0) setSpeedKmH(0);
                if (cadenceRpm !== 0) setCadenceRpm(0);
                return;
            }

            // If we ARE getting packets but wheel hasn't turned for 2 seconds
            if (now - lastWheelUpdateRef.current > 2000) {
                if (speedKmH !== 0) setSpeedKmH(0);
            }

            // If we ARE getting packets but crank hasn't turned for 2 seconds
            if (now - lastCrankUpdateRef.current > 2000) {
                if (cadenceRpm !== 0) setCadenceRpm(0);
            }
        }, 500);

        return () => clearInterval(interval);
    }, [isConnected, speedKmH, cadenceRpm]);

    const handleCharacteristicValueChanged = useCallback((event: Event) => {
        const characteristic = event.target as BluetoothRemoteGATTCharacteristic;
        const value = characteristic.value;
        if (!value) return;

        const now = Date.now();
        lastUpdateRef.current = now;

        // CSC Measurement Flags (1 byte)
        const flags = value.getUint8(0);
        const wheelRevolutionDataPresent = (flags & 0x01) === 0x01;
        const crankRevolutionDataPresent = (flags & 0x02) === 0x02;

        let offset = 1;

        if (wheelRevolutionDataPresent) {
            // Wheel revolutions stored in 4 bytes (Little Endian)
            const cumulativeRevolutions = value.getUint32(offset, true);
            offset += 4;
            // Last wheel event time stored in 2 bytes (Little Endian, 1/1024s resolution)
            const lastWheelEventTime = value.getUint16(offset, true);
            offset += 2;

            const prev = previousDataRef.current;

            if (prev.initialWheelRevolutions === -1) {
                prev.initialWheelRevolutions = cumulativeRevolutions;
                prev.wheelRevolutions = cumulativeRevolutions;
                prev.wheelEventTime = lastWheelEventTime;
                lastWheelUpdateRef.current = now;
            } else {
                // Calculate time diff handling 16-bit wraparound
                let timeDiff = lastWheelEventTime - prev.wheelEventTime;
                if (timeDiff < 0) timeDiff += 65536;

                // Calculate revolution diff handling 32-bit wraparound
                let revDiff = cumulativeRevolutions - prev.wheelRevolutions;
                if (revDiff < 0) revDiff += 4294967296;

                const timeDiffSeconds = timeDiff / 1024;

                if (revDiff > 0 && timeDiffSeconds > 0) {
                    const distanceMeters = revDiff * WHEEL_CIRCUMFERENCE_M;
                    const totalDistanceMeters = (cumulativeRevolutions - prev.initialWheelRevolutions) * WHEEL_CIRCUMFERENCE_M;
                    const speedKmh = (distanceMeters / timeDiffSeconds) * 3.6;

                    setSpeedKmH(speedKmh);
                    setDistanceKm(totalDistanceMeters / 1000);
                    lastWheelUpdateRef.current = now;
                } else if (revDiff === 0 && (now - lastWheelUpdateRef.current > 1500)) {
                    // It's been 1.5s since the last actual revolution pulse
                    setSpeedKmH(0);
                }

                prev.wheelRevolutions = cumulativeRevolutions;
                prev.wheelEventTime = lastWheelEventTime;
            }
        }

        if (crankRevolutionDataPresent) {
            // Crank revolutions stored in 2 bytes (Little Endian)
            const cumulativeCrankRevolutions = value.getUint16(offset, true);
            offset += 2;
            // Last crank event time stored in 2 bytes (1/1024s resolution)
            const lastCrankEventTime = value.getUint16(offset, true);
            offset += 2;

            const prev = previousDataRef.current;

            if (prev.crankRevolutions !== 0 || prev.crankEventTime !== 0) {
                let timeDiff = lastCrankEventTime - prev.crankEventTime;
                if (timeDiff < 0) timeDiff += 65536;

                let revDiff = cumulativeCrankRevolutions - prev.crankRevolutions;
                if (revDiff < 0) revDiff += 65536;

                const timeDiffSeconds = timeDiff / 1024;

                if (revDiff > 0 && timeDiffSeconds > 0) {
                    // Cadence (RPM) = (revDiff / timeDiffSeconds) * 60
                    const rpm = (revDiff / timeDiffSeconds) * 60;
                    setCadenceRpm(rpm);
                    lastCrankUpdateRef.current = now;
                } else if (revDiff === 0 && (now - lastCrankUpdateRef.current > 2000)) {
                    // No new crank pulses for 2s
                    setCadenceRpm(0);
                }
            }

            prev.crankRevolutions = cumulativeCrankRevolutions;
            prev.crankEventTime = lastCrankEventTime;
        }
    }, []);

    const disconnect = useCallback(() => {
        if (deviceRef.current && deviceRef.current.gatt?.connected) {
            deviceRef.current.gatt.disconnect();
        }
        setIsConnected(false);
        setSpeedKmH(0);
        setCadenceRpm(0);
        setDistanceKm(0);
        previousDataRef.current = {
            wheelRevolutions: 0,
            wheelEventTime: 0,
            initialWheelRevolutions: -1,
            crankRevolutions: 0,
            crankEventTime: 0
        };
    }, []);

    const connect = useCallback(async () => {
        try {
            setError(null);
            const nav = navigator as any;
            if (!nav.bluetooth) {
                throw new Error('Web Bluetooth is not supported in this browser or requires HTTPS.');
            }

            console.log('[Bluetooth] Requesting device...');
            const device = await nav.bluetooth.requestDevice({
                filters: [{ services: [CSC_SERVICE_UUID] }],
            });

            deviceRef.current = device;
            console.log(`[Bluetooth] Device selected: ${device.name}`);

            device.removeEventListener('gattserverdisconnected', disconnect);
            device.addEventListener('gattserverdisconnected', (_event: any) => {
                console.warn('[Bluetooth] GATT Server disconnected!');
                disconnect();
            });

            if (!device.gatt) {
                throw new Error('Bluetooth device GATT server is not available.');
            }

            console.log('[Bluetooth] Connecting to GATT server...');
            const server = await device.gatt.connect();

            if (!server.connected) {
                throw new Error('Failed to connect to GATT server.');
            }

            console.log('[Bluetooth] Retrieving CSC Service...');
            const service = await server.getPrimaryService(CSC_SERVICE_UUID);

            console.log('[Bluetooth] Retrieving CSC Measurement Characteristic...');
            const characteristic = await service.getCharacteristic(CSC_MEASUREMENT_UUID);

            characteristic.removeEventListener('characteristicvaluechanged', handleCharacteristicValueChanged);
            characteristic.addEventListener('characteristicvaluechanged', handleCharacteristicValueChanged);

            console.log('[Bluetooth] Starting notifications...');
            await characteristic.startNotifications();

            console.log('[Bluetooth] Connection successful and notifications started.');
            lastUpdateRef.current = Date.now();
            setIsConnected(true);
        } catch (err: any) {
            console.error('[Bluetooth Error]', err);
            // Specifically catch the "GATT Server is disconnected" error which can happen during setup
            if (err.message?.includes('GATT Server is disconnected')) {
                setError('連線中斷：感測器連線不穩定，請嘗試重新連線或接近感測器。');
            } else {
                setError(err.message || 'Bluetooth connection failed');
            }
            disconnect();
        }
    }, [handleCharacteristicValueChanged, disconnect]);

    return { isConnected, speedKmH, distanceKm, cadenceRpm, connect, disconnect, error };
}
