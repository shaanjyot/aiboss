export type AgentState =
  | "idle"
  | "listening"
  | "transcribing"
  | "understanding"
  | "working_on_it"
  | "creating_transaction"
  | "generating_response"
  | "awaiting_confirmation"
  | "speaking"
  | "completed"
  | "error";

export function agentStateLabel(state: AgentState): string {
  switch (state) {
    case "idle":
      return "Tap mic to start talking";
    case "listening":
      return "Listening…";
    case "transcribing":
      return "Transcribing…";
    case "understanding":
      return "Understanding…";
    case "working_on_it":
      return "Working on it…";
    case "creating_transaction":
      return "Updating your books…";
    case "generating_response":
      return "Preparing reply…";
    case "awaiting_confirmation":
      return "Waiting for your yes…";
    case "speaking":
      return "Speaking…";
    case "completed":
      return "Done";
    case "error":
      return "Something went wrong";
    default: {
      const _exhaustive: never = state;
      return _exhaustive;
    }
  }
}
