// Experiment 9: Browser Web Speech API, language en-IN.
export function createSpeechRecognizer(onText, onError) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    onError("Speech recognition is not supported by this browser.");
    return null;
  }
  const recognition = new Recognition();
  recognition.lang = "en-IN";
  recognition.interimResults = true;
  recognition.onresult = event => {
    let transcript = "";
    for (let index = event.resultIndex; index < event.results.length; index++) {
      transcript += event.results[index][0].transcript;
    }
    onText(transcript);
  };
  recognition.onerror = event => onError(event.error);
  return recognition;
}
