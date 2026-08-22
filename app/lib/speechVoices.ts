const MALE = /male|man|boy|niwat|prasit|suraphol|somchai|yunyang|yunjian|yunye|yunfeng/i;
const FEMALE = /female|woman|girl|kanya|narisa|premwadee|achara|xiaoxiao|xiaoyi|xiaoshuang|huihui/i;

/** Prefer a male system voice so พี่ทุยตุ้ย does not sound like a woman. */
export function pickMaleVoice(lang: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const prefix = lang.split("-")[0] ?? lang;
  const pool = voices.filter((voice) => voice.lang === lang || voice.lang.startsWith(prefix));
  return (
    pool.find((voice) => MALE.test(`${voice.name} ${voice.voiceURI}`)) ??
    pool.find((voice) => !FEMALE.test(`${voice.name} ${voice.voiceURI}`)) ??
    voices.find((voice) => voice.lang === lang) ??
    voices.find((voice) => voice.lang.startsWith(prefix))
  );
}
