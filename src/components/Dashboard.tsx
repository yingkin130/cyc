import React from 'react';

const Dashboard: React.FC = () => {
    return (
        <div className="glass-panel" style={{ padding: '3rem', zIndex: 1, minWidth: '400px', textAlign: 'center' }}>
            <h1 style={{ marginBottom: '1rem', color: 'var(--text-primary)' }}>Cycling Dashboard</h1>
            <p style={{ color: 'var(--text-secondary)' }}>Welcome to your modern cycling experience.</p>
        </div>
    );
};

export default Dashboard;
