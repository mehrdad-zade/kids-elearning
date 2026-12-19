import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { Settings } from "../web/src/lib/settings.ts";
import { selectedModel } from "./config.ts";

const Story = z.object({
  title: z.string(),
  paragraph: z.string(),
  words_to_practice: z.array(z.string()),
});
export type Story = z.infer<typeof Story>;

export class AiUnavailable extends Error {}

let client: Anthropic | null = null;
function getClient() {
  if (!client) client = new Anthropic();
  return client;
}

export async function generateStory(opts: {
  name: string;
  age: number;
  settings: Settings;
  topic?: string;
  trickyWords: string[];
}): Promise<Story> {
  const { name, age, settings, trickyWords } = opts;
  const ai = settings.ai;
  const topics = ai.topics.split(",").map((t) => t.trim()).filter(Boolean);
  const topic = opts.topic?.trim() || topics[Math.floor(Math.random() * topics.length)] || "a fun day";
  const sight = ai.sightWords.split(",").map((t) => t.trim()).filter(Boolean);
  const tricky = [...new Set([...ai.trickyWords.split(",").map((t) => t.trim()).filter(Boolean), ...trickyWords])];

  const rules = [
    `The reader is ${age} years old and is learning to read and type. Write for that age.`,
    `Write exactly ${ai.sentences} sentence${ai.sentences === 1 ? "" : "s"} as one paragraph about: ${topic}.`,
    `Use only words of at most ${ai.maxWordLength} letters, except proper names.`,
    `Use correct capitalization (sentence starts, names, "I") and varied punctuation where it fits the age: full stops, at least one question mark or exclamation mark when there is more than one sentence${age >= 7 ? ", commas, and maybe a short quote with double quotes" : ""}.`,
    `Use only plain ASCII characters: straight quotes, no dashes, no ellipses, no emoji, no digits (write numbers as words).`,
    `If you use dialogue, punctuate it correctly, e.g. "Can we play?" asked Sam. Keep dialogue rare for young readers.`,
    `Keep it warm, positive and concrete. No scary or sad content.`,
  ];
  if (ai.includeName && name) rules.push(`Include the reader's name, ${name}, as a character.`);
  if (sight.length) rules.push(`Use several of these sight words naturally: ${sight.join(", ")}.`);
  if (tricky.length)
    rules.push(`The reader has been practicing these words; include as many as fit naturally: ${tricky.slice(0, 12).join(", ")}.`);
  rules.push(`In words_to_practice, list up to 5 words from the paragraph worth practicing.`);

  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    throw new AiUnavailable("No ANTHROPIC_API_KEY set in .env");
  }

  try {
    const response = await getClient().messages.parse({
      model: selectedModel(),
      max_tokens: 2000,
      output_config: { effort: "low", format: zodOutputFormat(Story) },
      system: "You write short, delightful reading-practice paragraphs for young children.",
      messages: [{ role: "user", content: rules.map((r) => `- ${r}`).join("\n") }],
    });
    if (response.stop_reason === "refusal" || !response.parsed_output) {
      throw new AiUnavailable("The AI did not return a story. Try again or paste text instead.");
    }
    const story = response.parsed_output;
    story.paragraph = story.paragraph.replace(/\s+/g, " ").trim();
    return story;
  } catch (err) {
    if (err instanceof AiUnavailable) throw err;
    if (err instanceof Anthropic.AuthenticationError) throw new AiUnavailable("The API key was rejected.");
    if (err instanceof Anthropic.RateLimitError) throw new AiUnavailable("Rate limited. Try again in a minute.");
    if (err instanceof Anthropic.APIConnectionError) throw new AiUnavailable("Could not reach the AI (offline?).");
    if (err instanceof Anthropic.APIError) throw new AiUnavailable(`AI error: ${err.message}`);
    throw err;
  }
}
