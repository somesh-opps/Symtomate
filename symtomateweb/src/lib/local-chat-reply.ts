export function generateLocalReply(userText: string): string {
  const normalized = userText.toLowerCase();

  const urgentSignals = [
    "chest pain",
    "difficulty breathing",
    "trouble breathing",
    "shortness of breath",
    "sudden weakness",
    "numbness",
    "face drooping",
    "severe bleeding",
    "suicidal",
  ];

  if (urgentSignals.some((signal) => normalized.includes(signal))) {
    return [
      "> ⚠️ **Red flag:** Your symptoms could be urgent. Call local emergency services now or go to the nearest emergency department.",
      "",
      "If you are alone, contact someone nearby right away.",
    ].join("\n");
  }

  if (normalized.includes("sore throat") || normalized.includes("fever")) {
    return [
      "That sounds uncomfortable. A sore throat with a mild fever is often caused by a viral infection, but it can have other causes too.",
      "",
      "Try this for now:",
      "- Rest and drink warm fluids",
      "- Use saltwater gargles if your throat feels irritated",
      "- Consider an over-the-counter pain reliever if it is safe for you",
      "",
      "Get medical help sooner if symptoms worsen, last more than a few days, or you develop trouble breathing, a rash, or severe pain.",
    ].join("\n");
  }

  if (normalized.includes("headache")) {
    return [
      "Headaches are common and can come from stress, dehydration, poor sleep, or an illness.",
      "",
      "Try this for now:",
      "- Drink water and eat something light if you have not eaten",
      "- Rest in a quiet, dim room",
      "- Take a break from screens for a bit",
      "",
      "Seek urgent care if the headache is sudden and severe, comes with weakness, confusion, vision changes, or a fever with neck stiffness.",
    ].join("\n");
  }

  if (
    normalized.includes("stomach") ||
    normalized.includes("abdominal") ||
    normalized.includes("nausea")
  ) {
    return [
      "Stomach pain can come from something mild like indigestion, but it is worth watching closely if it does not improve.",
      "",
      "Try this for now:",
      "- Sip fluids and eat bland foods if you can tolerate them",
      "- Avoid heavy, greasy, or spicy meals for a bit",
      "- Rest and note whether the pain is getting better or worse",
      "",
      "Get urgent care if the pain becomes severe, is focused in one spot, or comes with vomiting, fever, black stools, or a swollen abdomen.",
    ].join("\n");
  }

  if (normalized.includes("sleep") || normalized.includes("insomnia")) {
    return [
      "Trouble sleeping is often linked to stress, routines, caffeine, or screen time.",
      "",
      "Try this tonight:",
      "- Keep the room cool, dark, and quiet",
      "- Avoid caffeine late in the day",
      "- Set aside screen time before bed if you can",
      "",
      "If poor sleep is lasting more than a couple of weeks or affecting daily life, it is worth discussing with a clinician.",
    ].join("\n");
  }

  return [
    "Thanks for sharing that. I can help you think through what might be going on and what to watch for next.",
    "",
    "For now, focus on rest, hydration, and noticing whether symptoms are improving or getting worse.",
    "",
    "If you notice new severe pain, trouble breathing, confusion, fainting, or another urgent change, seek medical care right away.",
    "",
    "I am not a doctor and cannot diagnose, but I can help you organize the next steps.",
  ].join("\n");
}