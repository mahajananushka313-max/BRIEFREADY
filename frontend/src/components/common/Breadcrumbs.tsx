import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#E0C9D2]">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <span key={item.label} className="flex items-center gap-1.5">
            {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-[#C4AAB7]" />}
            {item.to && !isLast ? (
              <Link to={item.to} className="hover:text-[#FFF0F4] transition-colors">
                {item.label}
              </Link>
            ) : (
              <span className={isLast ? 'font-medium text-[#FFF0F4]' : ''}>{item.label}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
