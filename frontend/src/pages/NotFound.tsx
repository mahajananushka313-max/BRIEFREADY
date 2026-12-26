import { Link } from 'react-router-dom';

export function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <h1 className="text-3xl font-semibold text-[#FFF0F4]">404</h1>
      <p className="mt-2 text-sm text-[#E0C9D2]">The page you are looking for does not exist.</p>
      <Link
        to="/"
        className="mt-5 rounded-lg bg-[#E85D87] px-4 py-2 text-xs font-medium text-[#FFF0F4] hover:bg-[#FF7FA8]"
      >
        Return to Dashboard
      </Link>
    </div>
  );
}
