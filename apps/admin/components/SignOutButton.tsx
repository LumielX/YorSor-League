export function SignOutButton({ className = '' }: { className?: string }) {
  return (
    <form action="/auth/signout" method="post">
      <button type="submit" className={`h-11 rounded-[10px] px-4 font-medium ${className}`}>ออกจากระบบ</button>
    </form>
  );
}
