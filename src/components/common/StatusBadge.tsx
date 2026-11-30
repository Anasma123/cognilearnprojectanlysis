import React from 'react';
import { getStatusBadgeClass, humanizeStatus } from '@/lib/utils/formatters';
import { Snowflake } from 'lucide-react';

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const isFrozen = String(status).toLowerCase() === 'frozen';
  const badgeClass = getStatusBadgeClass(status);
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${badgeClass} ${className}`}
    >
      {isFrozen ? (
        <Snowflake className="w-3 h-3 mr-1 text-cyan-600 shrink-0" />
      ) : (
        <span className="w-1.5 h-1.5 mr-1.5 rounded-full bg-current opacity-75" />
      )}
      {humanizeStatus(status)}
    </span>
  );
}
