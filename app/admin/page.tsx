"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

type Location = {
  id: number;
  name: string;
  country: string;
  region: string;
  city: string;
  latitude: number;
  longitude: number;
  difficulty: string;
  category: string;
  verificationStatus: string;
};
type Challenge = {
  id: number;
  date: string;
  title: string;
  roundCount: number;
  status: string;
  source: string;
  locationIds: number[];
  canManage: boolean;
};
type User = { email: string; role: string };
type ClueDraft = { label: string; text: string };
const emptyClues = (): ClueDraft[] => [
  { label: "Country", text: "" },
  { label: "Region", text: "" },
  { label: "City", text: "" },
  { label: "Detail", text: "" },
];
const field =
  "mt-1.5 h-11 w-full rounded-control border border-border bg-background px-3 text-sm";
const label = "block text-sm font-medium";

export default function AdminPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [locations, setLocations] = useState<Location[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [locationsJSON, setLocationsJSON] = useState("");
  const [name, setName] = useState("");
  const [country, setCountry] = useState("Nigeria");
  const [region, setRegion] = useState("");
  const [city, setCity] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [difficulty, setDifficulty] = useState("medium");
  const [category, setCategory] = useState("landmark");
  const [imageUrl, setImageUrl] = useState("");
  const [provider, setProvider] = useState("");
  const [attribution, setAttribution] = useState("");
  const [license, setLicense] = useState("");
  const [clues, setClues] = useState<ClueDraft[]>(emptyClues);
  const [challengeTitle, setChallengeTitle] = useState("Nigeria Field Notes");
  const [challengeDate, setChallengeDate] = useState("");
  const [roundCount, setRoundCount] = useState(5);
  const [challengeStatus, setChallengeStatus] = useState("published");
  const [editingChallengeId, setEditingChallengeId] = useState<number | null>(
    null,
  );
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const selectedLocations = useMemo(
    () =>
      selectedIds
        .map((id) => locations.find((location) => location.id === id))
        .filter((location): location is Location => Boolean(location)),
    [selectedIds, locations],
  );
  const jsonImportPreview = useMemo(() => {
    if (!locationsJSON.trim())
      return { count: 0, names: [] as string[], error: "" };
    try {
      const value: unknown = JSON.parse(locationsJSON);
      if (
        !value ||
        typeof value !== "object" ||
        !Array.isArray((value as { locations?: unknown }).locations)
      ) {
        return {
          count: 0,
          names: [] as string[],
          error: 'Top level must be an object with a "locations" array.',
        };
      }
      const entries = (value as { locations: unknown[] }).locations;
      if (entries.length < 1 || entries.length > 100) {
        return {
          count: entries.length,
          names: [] as string[],
          error: "Paste between 1 and 100 locations.",
        };
      }
      const names = entries.map((entry) => {
        if (!entry || typeof entry !== "object" || !("name" in entry))
          return "Unnamed location";
        return typeof entry.name === "string" ? entry.name : "Unnamed location";
      });
      const invalidIndex = entries.findIndex((entry) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry))
          return true;
        const location = entry as Record<string, unknown>;
        return (
          typeof location.name !== "string" ||
          !location.name.trim() ||
          typeof location.country !== "string" ||
          !location.country.trim() ||
          typeof location.imageUrl !== "string" ||
          !location.imageUrl.trim() ||
          typeof location.latitude !== "number" ||
          location.latitude < -90 ||
          location.latitude > 90 ||
          typeof location.longitude !== "number" ||
          location.longitude < -180 ||
          location.longitude > 180 ||
          !["easy", "medium", "hard"].includes(String(location.difficulty)) ||
          (location.clues !== undefined &&
            (!Array.isArray(location.clues) || location.clues.length > 4))
        );
      });
      return {
        count: entries.length,
        names,
        error:
          invalidIndex >= 0
            ? `Location ${invalidIndex + 1} is missing required fields or has invalid values.`
            : "",
      };
    } catch {
      return {
        count: 0,
        names: [] as string[],
        error: "The JSON is not valid yet.",
      };
    }
  }, [locationsJSON]);
  async function refresh() {
    const [nextLocations, nextChallenges] = await Promise.all([
      api<Location[]>("/api/admin/locations"),
      api<Challenge[]>("/api/admin/challenges"),
    ]);
    setLocations(nextLocations);
    setChallenges(nextChallenges);
  }
  useEffect(() => {
    api<User>("/api/me")
      .then(async (value) => {
        setUser(value);
        if (value.role === "admin") {
          try {
            await refresh();
          } catch (e) {
            setError(
              e instanceof Error ? e.message : "Could not load admin data",
            );
          }
        }
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Sign in required"),
      )
      .finally(() => setAuthChecked(true));
  }, []);
  async function saveLocation(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await api<{ id: number }>("/api/admin/content", {
        method: "POST",
        body: JSON.stringify({
          name,
          country,
          region,
          city,
          latitude: Number(latitude),
          longitude: Number(longitude),
          difficulty,
          category,
          imageUrl,
          provider,
          attribution,
          license,
          clues,
        }),
      });
      setNotice(`Saved ${name} as location #${result.id}.`);
      setName("");
      setRegion("");
      setCity("");
      setLatitude("");
      setLongitude("");
      setImageUrl("");
      setProvider("");
      setAttribution("");
      setLicense("");
      setClues(emptyClues());
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save location");
    } finally {
      setSaving(false);
    }
  }
  async function importLocations(event: FormEvent) {
    event.preventDefault();
    if (jsonImportPreview.error || !jsonImportPreview.count) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await api<{ count: number; ids: number[] }>(
        "/api/admin/locations/import",
        { method: "POST", body: locationsJSON },
      );
      setNotice(
        `Imported ${result.count} locations. They are available to add to a challenge.`,
      );
      setLocationsJSON("");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not import locations");
    } finally {
      setSaving(false);
    }
  }
  async function saveChallenge(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (selectedIds.length !== roundCount)
        throw new Error(
          `Select exactly ${roundCount} locations in round order.`,
        );
      const payload = {
        date: challengeDate,
        title: challengeTitle,
        roundCount,
        status: challengeStatus,
        source: "manual",
        locationIds: selectedIds,
      };
      if (editingChallengeId) {
        await api(`/api/admin/challenges/${editingChallengeId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setNotice(
          `${challengeStatus === "published" ? "Published" : "Saved draft"} “${challengeTitle}” for ${challengeDate}.`,
        );
      } else {
        await api("/api/admin/challenges", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setNotice(
          `${challengeStatus === "published" ? "Published" : "Saved draft"} “${challengeTitle}” for ${challengeDate}.`,
        );
      }
      resetChallengeForm();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save challenge");
    } finally {
      setSaving(false);
    }
  }
  function resetChallengeForm() {
    setEditingChallengeId(null);
    setChallengeTitle("Nigeria Field Notes");
    setChallengeDate("");
    setRoundCount(5);
    setChallengeStatus("published");
    setSelectedIds([]);
  }
  function editChallenge(challenge: Challenge) {
    if (!challenge.canManage) return;
    setEditingChallengeId(challenge.id);
    setChallengeTitle(challenge.title);
    setChallengeDate(challenge.date);
    setRoundCount(challenge.roundCount);
    setChallengeStatus(challenge.status);
    setSelectedIds(challenge.locationIds);
    setError("");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function deleteChallenge(challenge: Challenge) {
    if (
      !challenge.canManage ||
      !window.confirm(
        `Delete the scheduled challenge “${challenge.title}” scheduled for ${challenge.date}?`,
      )
    )
      return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await api<void>(`/api/admin/challenges/${challenge.id}`, {
        method: "DELETE",
      });
      if (editingChallengeId === challenge.id) resetChallengeForm();
      setNotice(`Deleted challenge “${challenge.title}”.`);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete draft");
    } finally {
      setSaving(false);
    }
  }
  function toggleLocation(id: number) {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : current.length < roundCount
          ? [...current, id]
          : current,
    );
  }
  if (!authChecked)
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <main className="mx-auto max-w-5xl px-5 py-16">
          Checking admin access…
        </main>
        <SiteFooter />
      </div>
    );
  if (user?.role !== "admin")
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <main className="mx-auto max-w-xl px-5 py-20">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            Content management
          </p>
          <h1 className="font-display mt-3 text-4xl">Admin access required</h1>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            {user
              ? "This account does not have the admin role."
              : error ||
                "Sign in with an admin account to manage locations and daily challenges."}
          </p>
          <Link
            href={user ? "/" : "/auth"}
            className="mt-7 inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            {user ? "Back home" : "Go to sign in"}
          </Link>
        </main>
        <SiteFooter />
      </div>
    );
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">
              Content management
            </p>
            <h1 className="font-display mt-2 text-4xl">Admin</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Signed in as {user.email}
          </p>
        </div>
        {error && (
          <p
            role="alert"
            className="mt-6 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="mt-6 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm text-primary"
          >
            {notice}
          </p>
        )}
        <div className="mt-8 grid items-start gap-8 xl:grid-cols-[1.1fr_.9fr]">
          <section className="rounded-card border border-border bg-card p-5 sm:p-7">
            <h2 className="font-display text-2xl">Add a location</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Save the place, image source and four clues together.
            </p>
            <form onSubmit={saveLocation} className="mt-6 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={label}>
                  Location name
                  <input
                    required
                    maxLength={160}
                    placeholder="e.g. Olumo Rock"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={field}
                  />
                </label>
                <label className={label}>
                  Country
                  <input
                    required
                    placeholder="e.g. Nigeria"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className={field}
                  />
                </label>
                <label className={label}>
                  State / region{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    optional
                  </span>
                  <input
                    placeholder="e.g. Ogun State"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className={field}
                  />
                </label>
                <label className={label}>
                  Nearest city{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    optional
                  </span>
                  <input
                    placeholder="e.g. Abeokuta"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className={field}
                  />
                </label>
                <label className={label}>
                  Latitude
                  <input
                    required
                    type="number"
                    min="-90"
                    max="90"
                    step="any"
                    placeholder="e.g. 7.1590"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    className={field}
                  />
                </label>
                <label className={label}>
                  Longitude
                  <input
                    required
                    type="number"
                    min="-180"
                    max="180"
                    step="any"
                    placeholder="e.g. 3.3450"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    className={field}
                  />
                </label>
                <label className={label}>
                  Difficulty
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className={field}
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </label>
                <label className={label}>
                  Category
                  <input
                    required
                    placeholder="e.g. landmark, natural, cultural"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={field}
                  />
                </label>
              </div>
              <div className="border-t border-border pt-5">
                <h3 className="font-medium">Primary image</h3>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Use a stable, publicly reachable image URL. Add source and
                  license details when available.
                </p>
                <div className="mt-4 grid gap-4">
                  <label className={label}>
                    Image URL
                    <input
                      required
                      type="url"
                      placeholder="https://example.com/location-photo.jpg"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      className={field}
                    />
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className={label}>
                      Provider / source{" "}
                      <span className="text-xs font-normal text-muted-foreground">
                        optional
                      </span>
                      <input
                        value={provider}
                        onChange={(e) => setProvider(e.target.value)}
                        placeholder="Photographer or collection"
                        className={field}
                      />
                    </label>
                    <label className={label}>
                      License{" "}
                      <span className="text-xs font-normal text-muted-foreground">
                        optional
                      </span>
                      <input
                        value={license}
                        onChange={(e) => setLicense(e.target.value)}
                        placeholder="e.g. CC BY 4.0"
                        className={field}
                      />
                    </label>
                  </div>
                  <label className={label}>
                    Attribution text{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      optional
                    </span>
                    <input
                      value={attribution}
                      onChange={(e) => setAttribution(e.target.value)}
                      placeholder="e.g. Photo by Name / source"
                      className={field}
                    />
                  </label>
                </div>
              </div>
              <div className="border-t border-border pt-5">
                <h3 className="font-medium">
                  Clues{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    optional · add up to four
                  </span>
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Leave the clue text blank to skip that level.
                </p>
                <div className="mt-3 space-y-3">
                  {clues.map((clue, index) => (
                    <div
                      key={index}
                      className="grid gap-3 sm:grid-cols-[130px_1fr]"
                    >
                      <label className={label}>
                        Level {index + 1}
                        <input
                          value={clue.label}
                          onChange={(e) =>
                            setClues((current) =>
                              current.map((item, i) =>
                                i === index
                                  ? { ...item, label: e.target.value }
                                  : item,
                              ),
                            )
                          }
                          className={field}
                        />
                      </label>
                      <label className={label}>
                        Clue text
                        <textarea
                          rows={2}
                          placeholder="Leave blank if this clue is not available"
                          value={clue.text}
                          onChange={(e) =>
                            setClues((current) =>
                              current.map((item, i) =>
                                i === index
                                  ? { ...item, text: e.target.value }
                                  : item,
                              ),
                            )
                          }
                          className="mt-1.5 w-full rounded-control border border-border bg-background px-3 py-2 text-sm"
                        />
                      </label>
                    </div>
                  ))}
                </div>
              </div>
              <button
                disabled={saving}
                className="h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
              >
                {saving ? "Saving…" : "Save location"}
              </button>
            </form>
          </section>
          <section className="rounded-card border border-border bg-card p-5 sm:p-7">
            <h2 className="font-display text-2xl">Import locations from JSON</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Paste a JSON object containing 1 to 100 locations. Each imported
              location needs a name, country, coordinates, difficulty, and image
              URL. Clues and image credits are optional. Importing only adds
              locations; it does not create or publish a challenge.
            </p>
            <form onSubmit={importLocations} className="mt-5 space-y-4">
              <label className={label}>
                JSON data
                <textarea
                  rows={14}
                  spellCheck={false}
                  value={locationsJSON}
                  onChange={(event) => setLocationsJSON(event.target.value)}
                  placeholder={'{\n  "locations": [\n    {\n      "name": "Olumo Rock",\n      "country": "Nigeria",\n      "region": "Ogun State",\n      "city": "Abeokuta",\n      "latitude": 7.1590,\n      "longitude": 3.3450,\n      "difficulty": "medium",\n      "category": "landmark",\n      "imageUrl": "https://example.com/olumo-rock.jpg",\n      "provider": "Photographer or collection",\n      "attribution": "Photo credit",\n      "license": "CC BY 4.0",\n      "clues": [{ "label": "Region", "text": "Found in southwestern Nigeria." }]\n    }\n  ]\n}'}
                  className="mt-1.5 min-h-64 w-full rounded-control border border-border bg-background px-3 py-2 font-mono text-xs leading-5"
                />
              </label>
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {locationsJSON.trim()
                  ? jsonImportPreview.error ||
                    `Ready to import ${jsonImportPreview.count} location${jsonImportPreview.count === 1 ? "" : "s"}${jsonImportPreview.names.length ? `: ${jsonImportPreview.names.slice(0, 4).join(", ")}${jsonImportPreview.names.length > 4 ? ", …" : ""}` : ""}.`
                  : "The JSON should use the same field names as the location form."}
              </p>
              <button
                disabled={saving || !jsonImportPreview.count || Boolean(jsonImportPreview.error)}
                className="h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
              >
                {saving ? "Importing…" : "Import locations"}
              </button>
            </form>
          </section>
          <div className="space-y-8">
            <section className="rounded-card border border-border bg-card p-5 sm:p-7">
              <h2 className="font-display text-2xl">
                {editingChallengeId
                  ? "Edit scheduled challenge"
                  : "Create a daily challenge"}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Choose distinct locations. Selection order becomes round order.
              </p>
              <form onSubmit={saveChallenge} className="mt-5 space-y-4">
                <label className={label}>
                  Challenge title
                  <input
                    required
                    value={challengeTitle}
                    onChange={(e) => setChallengeTitle(e.target.value)}
                    className={field}
                  />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className={label}>
                    Challenge date
                    <input
                      required
                      type="date"
                      value={challengeDate}
                      onChange={(e) => setChallengeDate(e.target.value)}
                      className={field}
                    />
                  </label>
                  <label className={label}>
                    Rounds
                    <select
                      value={roundCount}
                      onChange={(e) => {
                        const count = Number(e.target.value);
                        setRoundCount(count);
                        setSelectedIds((ids) => ids.slice(0, count));
                      }}
                      className={field}
                    >
                      <option value="5">5 rounds</option>
                      <option value="4">4 rounds</option>
                      <option value="3">3 rounds</option>
                      <option value="2">2 rounds</option>
                      <option value="1">1 round</option>
                    </select>
                  </label>
                  <label className={label}>
                    Status
                    <select
                      value={challengeStatus}
                      onChange={(e) => setChallengeStatus(e.target.value)}
                      className={field}
                    >
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                    </select>
                  </label>
                </div>
                <div>
                  <p className={label}>
                    Locations in round order{" "}
                    <span className="font-mono text-xs text-muted-foreground">
                      ({selectedIds.length}/{roundCount})
                    </span>
                  </p>
                  <div className="mt-2 max-h-64 space-y-2 overflow-y-auto rounded-lg border border-border p-2">
                    {locations.map((location) => (
                      <label
                        key={location.id}
                        className="flex cursor-pointer items-center gap-3 rounded-md p-2 text-sm hover:bg-secondary"
                      >
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(location.id)}
                          onChange={() => toggleLocation(location.id)}
                          disabled={
                            !selectedIds.includes(location.id) &&
                            selectedIds.length >= roundCount
                          }
                          className="accent-primary"
                        />
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-secondary font-mono text-xs">
                          {selectedIds.includes(location.id)
                            ? selectedIds.indexOf(location.id) + 1
                            : "·"}
                        </span>
                        <span>
                          {location.name}
                          <span className="block text-xs text-muted-foreground">
                            {location.city}, {location.region}
                          </span>
                        </span>
                      </label>
                    ))}
                    {!locations.length && (
                      <p className="p-3 text-sm text-muted-foreground">
                        Add locations first.
                      </p>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {selectedLocations.map((location, index) => (
                      <span
                        key={location.id}
                        className="rounded-full bg-secondary px-3 py-1 text-xs"
                      >
                        {index + 1}. {location.name}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    disabled={saving || selectedIds.length !== roundCount}
                    className="h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                  >
                    {saving
                      ? "Saving…"
                      : editingChallengeId
                        ? challengeStatus === "published"
                          ? "Publish changes"
                          : "Save draft changes"
                        : challengeStatus === "published"
                          ? "Publish challenge"
                          : "Save draft"}
                  </button>
                  {editingChallengeId && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={resetChallengeForm}
                      className="h-11 rounded-full border border-border px-5 text-sm"
                    >
                      Cancel edit
                    </button>
                  )}
                </div>
              </form>
            </section>
            <section className="rounded-card border border-border bg-card p-5 sm:p-7">
              <h2 className="font-display text-2xl">Location library</h2>
              <div className="mt-4 divide-y divide-border">
                {locations.map((location) => (
                  <div key={location.id} className="py-3">
                    <p className="text-sm font-medium">
                      #{location.id} · {location.name}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {location.city}, {location.region} ·{" "}
                      {location.latitude.toFixed(4)},{" "}
                      {location.longitude.toFixed(4)}
                    </p>
                  </div>
                ))}
                {!locations.length && (
                  <p className="py-4 text-sm text-muted-foreground">
                    No locations saved yet.
                  </p>
                )}
              </div>
            </section>
            <section className="rounded-card border border-border bg-card p-5 sm:p-7">
              <h2 className="font-display text-2xl">Scheduled challenges</h2>
              <div className="mt-4 divide-y divide-border">
                {challenges.slice(0, 10).map((challenge) => (
                  <div
                    key={challenge.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium">{challenge.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {challenge.date} · {challenge.roundCount} rounds
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded-full bg-secondary px-2.5 py-1 text-[10px] uppercase tracking-wide">
                        {challenge.status}
                      </span>
                      {challenge.canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => editChallenge(challenge)}
                            className="rounded-full border border-border px-3 py-1 text-xs"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void deleteChallenge(challenge)}
                            className="rounded-full border border-destructive/40 px-3 py-1 text-xs text-destructive disabled:opacity-50"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
                {!challenges.length && (
                  <p className="py-4 text-sm text-muted-foreground">
                    No challenges created yet.
                  </p>
                )}
              </div>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
