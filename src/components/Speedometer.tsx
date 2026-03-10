import React from 'react';

interface SpeedometerProps {
    speed: number;
}

const Speedometer: React.FC<SpeedometerProps> = ({ speed }) => {
    const isMoving = speed > 0.5;

    return (
        <div className="speedometer-container">
            <div className={`speed-ring ${isMoving ? 'pulsing' : ''}`}>
                <div className="speed-inner-ring">
                    <div className="speed-content">
                        <span className="speed-value">{speed.toFixed(1)}</span>
                        <span className="speed-unit">km/h</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Speedometer;
