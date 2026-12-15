import type { Turn } from "../data/types";
export async function ask(
  text: string,
  question: string,
  target: string,
  history: Turn[],
  signal: AbortSignal,
  onText: (value: string) => void,
  research = false,
) {
  const response = await fetch("/api/assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Agora": "reader" },
    body: JSON.stringify({
      text,
      question,
      target,
      research,
      history: history.slice(-6).map(({ question, answer }) => ({
        question,
        answer: answer.slice(0, 2400),
      })),
    }),
    signal,
  });
  if (!response.ok || !response.body)
    throw new Error((await response.text()) || "模型不可用");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      const lines = pending.split("\n");
      pending = done ? "" : lines.pop()!;
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.error) throw new Error("模型生成失败");
        if (event.message?.content) onText(event.message.content);
        if (event.done) {
          if (event.done_reason === "length")
            throw new Error("已达到生成上限，结果可能不完整。");
          return;
        }
      }
      if (done) throw new Error("输出中断，请重试。");
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
