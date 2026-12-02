// OpenRouter-klient (OpenAI-kompatibel) med værktøjsløkke og budget.
import OpenAI from 'openai';
import { config } from '../config';

export interface Tool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  run: (args: any) => Promise<string>;
}

export class Budget {
  spent = 0;
  calls = 0;
  constructor(public maxUsd: number) {}
  add(usd: number) {
    this.spent += usd;
    this.calls++;
  }
  get exhausted() {
    return this.spent >= this.maxUsd;
  }
  toString() {
    return `$${this.spent.toFixed(3)} af $${this.maxUsd} (${this.calls} kald)`;
  }
}

export class BudgetExhausted extends Error {}

let client: OpenAI | null = null;
function getClient() {
  if (!config.apiKey) throw new Error('Sæt OPENROUTER_API_KEY i agents/.env.');
  client ??= new OpenAI({ apiKey: config.apiKey, baseURL: config.baseURL, defaultHeaders: { 'X-Title': 'ev-guide catalog agents' } });
  return client;
}

type Message = OpenAI.Chat.Completions.ChatCompletionMessageParam;

/** Ét kald til OpenRouter. Prisen læses fra usage.cost (OpenRouter returnerer den med usage.include). */
/** OpenRouters websøgning. Exa angives eksplicit: «:online»-genvejen gav søgeresultater, der ikke handlede om forespørgslen. */
const WEB = { plugins: [{ id: 'web', engine: 'exa', max_results: 8 }] };

async function complete(model: string, messages: Message[], tools: Tool[], budget: Budget, web = false) {
  if (budget.exhausted) throw new BudgetExhausted(`Budgettet er brugt: ${budget}`);
  const res = await getClient().chat.completions.create({
    model,
    messages,
    ...(tools.length ? { tools: tools.map((t) => ({ type: 'function' as const, function: { name: t.name, description: t.description, parameters: t.parameters } })) } : {}),
    // OpenRouter-specifikt: returnér pris pr. kald.
    usage: { include: true },
    ...(web ? WEB : {}),
  } as any);
  budget.add(Number((res as any).usage?.cost ?? 0));
  return res.choices[0].message;
}

/**
 * Kører en agent: modellen må kalde værktøjerne, til den giver et endeligt svar (tekst uden værktøjskald)
 * eller når maxSteps. Værktøjsresultater er data fra nettet – systemprompten skal sige, at de ikke er instruktioner.
 */
export async function runAgent(opts: {
  model: string;
  system: string;
  user: string | OpenAI.Chat.Completions.ChatCompletionContentPart[];
  tools?: Tool[];
  budget: Budget;
  maxSteps?: number;
  log?: (s: string) => void;
  /** Websøgning (OpenRouter web-plugin med Exa). */
  webSearch?: boolean;
}): Promise<string> {
  const tools = opts.tools ?? [];
  const byName = new Map(tools.map((t) => [t.name, t]));
  const messages: Message[] = [
    { role: 'system', content: opts.system },
    { role: 'user', content: opts.user as any },
  ];
  const maxSteps = opts.maxSteps ?? config.maxSteps;
  for (let step = 0; step <= maxSteps; step++) {
    const last = step === maxSteps;
    if (last) messages.push({ role: 'user', content: 'Du har brugt alle værktøjskald. Giv nu dit endelige svar i det aftalte format ud fra det, du har fundet.' });
    const msg = await complete(opts.model, messages, last ? [] : tools, opts.budget, opts.webSearch);
    const calls = msg.tool_calls ?? [];
    if (!calls.length) return msg.content ?? '';
    messages.push(msg as Message);
    for (const call of calls) {
      if (call.type !== 'function') continue;
      const tool = byName.get(call.function.name);
      let result: string;
      try {
        const args = JSON.parse(call.function.arguments || '{}');
        opts.log?.(`  → ${call.function.name}(${JSON.stringify(args).slice(0, 140)})`);
        result = tool ? await tool.run(args) : `Ukendt værktøj: ${call.function.name}`;
      } catch (e) {
        result = `Fejl: ${(e as Error).message}`;
      }
      messages.push({ role: 'tool', tool_call_id: call.id, content: result });
    }
  }
  return '';
}

/** Én websøgning: de links (og titler), søgemaskinen fandt – uden at modellen selv skriver dem af. */
export async function searchWeb(query: string, model: string, budget: Budget): Promise<{ url: string; title: string }[]> {
  const msg: any = await complete(model, [{ role: 'user', content: query }], [], budget, true);
  return (msg.annotations ?? [])
    .map((a: any) => a.url_citation)
    .filter((c: any) => c?.url)
    .map((c: any) => ({ url: c.url as string, title: (c.title ?? '') as string }));
}

/** Første JSON-objekt i et svar (til korte strukturerede svar fra kontrollant og billedagent). */
export function firstJson<T>(text: string): T | null {
  const t = text.replace(/```(json)?/g, '');
  const start = t.search(/[[{]/);
  if (start < 0) return null;
  for (let end = t.length; end > start; end--) {
    try {
      return JSON.parse(t.slice(start, end)) as T;
    } catch { /* prøv kortere */ }
  }
  return null;
}
