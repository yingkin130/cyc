import React from 'react';
import Speedometer from './Speedometer';
import StatCard from './StatCard';
import { useCyclingSensor } from '../hooks/useCyclingSensor';
import './Dashboard.css';

const Dashboard: React.FC = () => {
    const { isConnected, speedKmH, distanceKm, cadenceRpm, connect, disconnect, error } = useCyclingSensor();

    const handleConnectClick = () => {
        if (isConnected) {
            disconnect();
        } else {
            connect();
        }
    };

    // If we have cadence but no speed, it might be a cadence-only sensor
    const mainValue = speedKmH > 0 || cadenceRpm === 0 ? speedKmH : cadenceRpm;
    const mainUnit = speedKmH > 0 || cadenceRpm === 0 ? 'km/h' : 'RPM';

    return (
        <div className="dashboard-grid">
            <header className="dashboard-header">
                <h1>Cycling Dashboard</h1>
                <button
                    className={`connect-btn ${isConnected ? 'connected' : ''}`}
                    onClick={handleConnectClick}
                >
                    {isConnected ? 'Disconnect' : 'Connect Sensor'}
                </button>
            </header>

            {error && (
                <div style={{ color: 'var(--danger-color)', textAlign: 'center', margin: '0 2rem', background: 'rgba(255, 59, 48, 0.1)', padding: '1rem', borderRadius: '12px', border: '1px solid var(--danger-color)' }}>
                    {error}
                </div>
            )}

            <main className="dashboard-content">
                <section className="main-display">
                    <Speedometer speed={mainValue} unit={mainUnit} />
                </section>

                <aside className="stats-sidebar">
                    <StatCard
                        title="Status"
                        value={isConnected ? 'Connected' : 'Offline'}
                        highlight={isConnected}
                    />
                    <StatCard
                        title="Cadence"
                        value={isConnected ? `${cadenceRpm.toFixed(0)}` : '--'}
                        subtitle="RPM"
                        highlight={cadenceRpm > 0}
                    />
                    <StatCard
                        title="Distance"
                        value={`${distanceKm.toFixed(2)} km`}
                    />
                    <StatCard
                        title="Speed"
                        value={isConnected ? `${speedKmH.toFixed(1)} km/h` : '--'}
                    />
                </aside>
            </main>
        </div>
    );
};

export default Dashboard;
