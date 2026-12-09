import { Badge } from '@/ds/ui/badge';

interface StatusBadgeProps {
  /** The text label to display inside the badge */
  label: string;
  /** Hex color for the badge background (e.g., "#28a745") */
  color: string;
  /** Optional className for additional styling */
  className?: string;
}

const StatusBadge = ({ label, color, className = '' }: StatusBadgeProps) => (
  <Badge
    variant='custom'
    style={{
      '--tone': color
    } as React.CSSProperties}>{label}</Badge>
);

export default StatusBadge;
