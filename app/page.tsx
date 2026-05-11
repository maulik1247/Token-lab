import { TemperatureCompare } from "@/components/TemperatureCompare";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-[1500px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
      <section className="flex-1">
        <TemperatureCompare />
      </section>
    </main>
  );
}
