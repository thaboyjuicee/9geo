import PlayRoundPage from "./play-client";

export const instant = false;

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ n: string }>;
  searchParams: Promise<{ challengeId?: string | string[] }>;
}) {
  const [{ n }, query] = await Promise.all([params, searchParams]);
  const challengeId = Array.isArray(query.challengeId)
    ? query.challengeId.join(",")
    : query.challengeId;
  return (
    <PlayRoundPage
      key={`${n}-${challengeId ?? "today"}`}
      roundNumber={Number(n || "1")}
      challengeId={challengeId}
    />
  );
}
