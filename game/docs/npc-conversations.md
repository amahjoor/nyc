# Talking to people in the city

Walk up to someone, press **G** and choose **Talk for a while**. Try “Where can I play basketball?”, “How far is it?” and “Show me on the map.” The person remembers which court you were talking about. Select the map choice to place the pin. Try asking for a subway station, a record store, a bagel, a library, a haircut or a hotel. A station pin marks a public entrance. A business needs to be open and in the loaded neighborhood. A distance is straight-line distance.

## Voice on a supported device

The microphone is optional. Use **Voice** to check whether your browser supports on-device US English recognition. **Set up** lets the browser obtain an English speech pack if needed. Neither step starts the microphone. Tap **Speak** to interrupt the character and say one line. Pause to send, or tap **Cancel** before it finishes. The recognition session ends after one result or 15 seconds. Typing, leaving the conversation or hiding the page cancels a recording. If the browser lacks the necessary features, use the text field or the suggested questions.

The game asks for [local recognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/processLocally). It does not switch to network recognition. The browser may [require a language pack](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/available_static). No raw microphone audio is saved by the game or broadcast to the lobby. The submitted transcript uses the same normal conversation history as typing. Other players do not receive that audio. The public game answers using the local character, relationship history, recent contact and world data. It can answer a limited set of questions. The local development chat service is separate.

## Costs and limits

Recognition and replies on this path incur no per-minute voice API charge. They use the player's CPU, memory, downloads and the site's ordinary asset delivery. The existing English synthesis model and WebAssembly runtime total about 86 MiB before transfer compression, separate from any speech pack. The game warms the voice worker near pedestrians. It keeps a single synthesis request pending so older replies do not queue up.

On one desktop Chromium test with a local static server, a simulated final transcript produced a real synthesized answer and mouth cues. The first 3-second answer took 4.62 seconds to generate from cold. Subsequent 1.15- and 3.10-second answers took 0.35 and 0.84 seconds. This measures synthesis only. Network startup, recognition accuracy, handset temperatures, concurrent rendering and actual microphone delay still need device testing.

## Optional free-form voice trial

There is no paid voice backend enabled. For an open-ended pilot, start with one character and one consenting speaker. For example, a diner regular could discuss their shift, recall a previous conversation and suggest an open restaurant. Give the model only the facts and allowed requests needed for that encounter. The game still checks proximity, item ownership, balances and player confirmation before changing anything. Keep ambient chatter local.

At the [published GPT-Live 1.1 rates](https://developers.openai.com/api/docs/pricing/) checked December 17, 2026, voice time costs $0.05 per active minute and $0.02 per standby minute, billed by the second. Additional model and tool calls, hosting and bandwidth need their own budget. For 30 days of use, multiply daily speakers by 30 and by the per-speaker daily cost.

| Speakers per day | Active minutes each | Standby minutes each | Monthly voice time |
| ---: | ---: | ---: | ---: |
| 20 | 2 | 0 | $60 |
| 100 | 5 | 0 | $750 |
| 100 | 5 | 10 | $1,350 |
| 1,000 | 5 | 0 | $7,500 |

A pilot could reserve a daily pool on the server before admitting a session. For example, $10 of voice time per day covers a maximum of 200 active minutes at that rate. Count standby, enforce a per-player allowance and a hard session timeout, and close idle sessions. Return to the existing dialogue when a limit or a connection fails. Use [WebRTC](https://developers.openai.com/api/docs/guides/voice-webrtc) with [server controls](https://developers.openai.com/api/docs/guides/voice-server-controls), short-lived access and private credentials on the server. Collect timing and usage counts for evaluation without logging audio or free-form transcripts.
