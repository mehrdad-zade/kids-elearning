// Reads the model choice from .env. Any variable named MODEL_<NAME>=True selects
// that model, e.g. MODEL_CLAUDE_HAIKU_5_5=True -> "claude-haiku-5-5".
// To try a model that isn't listed in .env, add a new MODEL_... line for it.

export const FALLBACK_MODEL = "claude-opus-5-5";

const isTrue = (v: string | undefined) => /^(true|yes|1|on)$/i.test((v ?? "").trim());

export function modelChoices(): { id: string; envVar: string; selected: boolean }[] {
  return Object.keys(process.env)
    .filter((k) => k.startsWith("MODEL_"))
    .sort()
    .map((k) => ({ envVar: k, id: k.slice("MODEL_".length).toLowerCase().replace(/_/g, "-"), selected: isTrue(process.env[k]) }));
}

export function selectedModel(): string {
  const chosen = modelChoices().filter((m) => m.selected);
  if (chosen.length > 1) {
    console.warn(`⚠️  More than one MODEL_...=True in .env (${chosen.map((c) => c.envVar).join(", ")}); using ${chosen[0].id}.`);
  }
  return chosen[0]?.id ?? FALLBACK_MODEL;
}
