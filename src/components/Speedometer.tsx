import React from 'react';

interface SpeedometerProps {
    speed: number;
    unit?: string;
}

const Speedometer: React.FC<SpeedometerProps> = ({ speed, unit = 'km/h' }) => {
    const isMoving = speed > 0.5;

    return (
        <div className="speedometer-container">
            <div className={`speed-ring ${isMoving ? 'pulsing' : ''}`}>
                <div className="speed-inner-ring">
                    <div className="speed-content">
                        <span className="speed-value">{speed.toFixed(unit === 'RPM' ? 0 : 1)}</span>
                        <span className="speed-unit">{unit}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Speedometer;
