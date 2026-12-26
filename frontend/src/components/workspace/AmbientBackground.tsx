export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      <div
        className="absolute -top-32 -left-24 h-96 w-96 rounded-full opacity-20 blur-3xl animate-float-slow"
        style={{ background: 'radial-gradient(circle, rgba(255,127,168,0.22), transparent 70%)' }}
      />
      <div
        className="absolute bottom-0 right-0 h-[28rem] w-[28rem] rounded-full opacity-20 blur-3xl animate-float-slow"
        style={{
          background: 'radial-gradient(circle, rgba(198,162,255,0.18), transparent 70%)',
          animationDelay: '2s',
        }}
      />
    </div>
  );
}
