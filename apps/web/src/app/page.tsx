export default function Home() {
  return (
    <main className="min-h-screen w-full bg-white dark:bg-slate-950">
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-blue-600 mb-4">UMP</h1>
          <p className="text-gray-600 dark:text-gray-300 mb-8">
            Social Commerce Marketplace - Buy, Sell, and Swap
          </p>
          <a
            href="/auth/login"
            className="inline-block px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            Get Started
          </a>
        </div>
      </div>
    </main>
  );
}
