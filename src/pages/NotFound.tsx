const NotFound = () => (
  <main className="min-h-screen flex items-center justify-center bg-black text-white px-5">
    <div className="max-w-lg text-center p-8 rounded-xl border border-zinc-800 bg-zinc-900">
      <p className="text-amber-400 font-bold mb-3">Page not found</p>
      <h1 className="text-4xl font-black mb-5">Nothing here. Your day still needs a plan.</h1>
      <p className="text-zinc-300 mb-6">The Operator puts revenue-generating work first, before growth and maintenance take over.</p>
      <a href="/app" className="inline-block rounded-lg bg-amber-500 px-6 py-3 text-black font-bold">Go plan it</a>
      <p className="mt-5"><a href="/" className="text-amber-400 underline">Back to The Operator</a></p>
    </div>
  </main>
);
export default NotFound;
