import React from 'react';
import Speedometer from './Speedometer';
import StatCard from './StatCard';
import { useCyclingSensor } from '../hooks/useCyclingSensor';
import './Dashboard.css';

const Dashboard: React.FC = () => {
    const { isConnected, speedKmH, distanceKm, connect, disconnect, error } = useCyclingSensor();

    const handleConnectClick = () => {
        if (isConnected) {
            disconnect();
        } else {
            connect();
        }
    };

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
                    <Speedometer speed={speedKmH} />
                </section>

                <aside className="stats-sidebar">
                    <StatCard
                        title="Status"
                        value={isConnected ? 'Connected' : 'Offline'}
                        highlight={isConnected}
                    />
                    <StatCard
                        title="Distance"
                        value={`${distanceKm.toFixed(2)} km`}
                    />
                    <StatCard
                        title="Max Speed"
                        value={isConnected && speedKmH > 0 ? `${Math.max(speedKmH, 0).toFixed(1)}` : '--'}
                        subtitle="km/h"
                    />
                    <StatCard
                        title="Est. Gear Ratio"
                        value={isConnected && speedKmH > 15 ? '48:16' : '--'}
                        subtitle="Based on generic 90rpm cadence"
                    />
                </aside>
            </main>
        </div>
    );
};

export default Dashboard;
