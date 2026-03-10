import type { ReactNode } from 'react';

interface StatCardProps {
    title: string;
    value: ReactNode;
    subtitle?: string;
    highlight?: boolean;
}

const StatCard: React.FC<StatCardProps> = ({ title, value, subtitle, highlight }) => {
    return (
        <div className={`glass-panel stat-card ${highlight ? 'highlight' : ''}`}>
            <div className="stat-info">
                <div className="stat-title">{title}</div>
                <div className="stat-value">{value}</div>
                {subtitle && <div className="stat-subtitle">{subtitle}</div>}
            </div>
        </div>
    );
};

export default StatCard;
