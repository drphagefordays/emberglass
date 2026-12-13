import { EmberglassSanctum } from "@/components/emberglass-sanctum"
import { loadInitialRadarData } from "@/lib/data"

export default async function HomePage() {
  const { authorsData, tasteData, booksData, runsData, discoveryHints, themesData } =
    await loadInitialRadarData()

  return (
    <EmberglassSanctum
      initialAuthors={authorsData}
      initialTaste={tasteData}
      initialBooks={booksData}
      initialRuns={runsData}
      discoveryHints={discoveryHints}
      themesData={themesData}
    />
  )
}
