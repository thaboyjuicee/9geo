import PlayRoundPage from "./play-client";

export const instant = false;

export default async function Page({ params }: { params: Promise<{ n: string }> }) {
  const { n } = await params;
  return <PlayRoundPage roundNumber={Number(n || "1")} />;
}
