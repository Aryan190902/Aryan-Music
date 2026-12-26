import { cn } from '@/lib/utils';

const Table = ({ className, ...props }) => (
  <div className="relative w-full overflow-x-auto">
    <table className={cn('w-full caption-bottom text-sm', className)} {...props} />
  </div>
);
const TableHeader = ({ className, ...props }) => <thead className={cn('bg-muted/60 [&_tr]:border-b', className)} {...props} />;
const TableBody = ({ className, ...props }) => <tbody className={cn('[&_tr:last-child]:border-0', className)} {...props} />;
const TableRow = ({ className, ...props }) => <tr className={cn('border-b', className)} {...props} />;
const TableHead = ({ className, ...props }) => (
  <th className={cn('h-11 px-4 text-left align-middle font-semibold text-muted-foreground', className)} {...props} />
);
const TableCell = ({ className, ...props }) => <td className={cn('px-4 py-3 align-middle', className)} {...props} />;

export { Table, TableBody, TableCell, TableHead, TableHeader, TableRow };
