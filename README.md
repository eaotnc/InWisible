# วัวนุ้ย (Nui AI)

วัวหน้าเกลียดที่ชวนเด็กวัย 6–8 ขวบสอนคำภาษาจีนให้มัน ผ่านไมโครโฟนในเบราว์เซอร์

นุ้ยไม่ใช่ครู มันเป็นเพื่อนร่วมเรียนที่ขี้ลืม มันถามเป็นภาษาไทยว่า *"คำว่าแมว
ภาษาจีนพูดว่าอะไรนะ นุ้ยลืมสนิทเลย"* เด็กตอบเป็นภาษาจีน ระบบฟังแล้วบอกว่าถูก
ใกล้เคียง หรือยังไม่ใช่ — เด็กได้เป็นคนสอน ไม่ใช่คนถูกสอน

## ทำไมต้องแยกเสียงนุ้ยกับเสียงคำศัพท์

- **เสียงนุ้ย** มาจากโมเดลเสียง `gpt-audio-1.5` ซึ่งแสดงบทเป็นวัวไทยได้โดยตรง
- **เสียงคำศัพท์จีน** เป็นเสียงต้นแบบที่ render เก็บไว้ล่วงหน้า เพื่อให้ทุกคน
  ได้ยินการออกเสียงชุดเดียวกันและเล่นได้แม้บริการภายนอกล่ม

นุ้ยจึงยังเป็นวัวไทยที่กำลังเรียนจีน และเปิด "เสียงเพื่อนจีน" ให้เด็กฟังเป็นต้นแบบ

## ชั้นของเสียงและการฟัง

ทุกชั้นถอยลงมาได้เอง แอปยังเล่นต่อได้แม้บริการข้างนอกล่มหรือยังไม่ได้ใส่ key

| งาน | ชั้นที่ 1 | ชั้นที่ 2 | ชั้นที่ 3 |
| --- | --- | --- | --- |
| เสียงไทยของนุ้ย | OpenAI `gpt-audio-1.5` native audio | ไฟล์ที่ render ไว้ใน `public/audio/th/` | `speechSynthesis` ของเบราว์เซอร์ |
| ฟังเด็กพูดจีน | iApp Chinese ASR | `webkitSpeechRecognition` ภาษา `zh-CN` | โหมดฝึกพูด (ไม่ตัดสิน) |
| เสียงต้นแบบภาษาจีน | ไฟล์ใน `public/audio/zh/` (commit ไว้แล้ว) | — | — |

เสียงต้นแบบภาษาจีนเป็นไฟล์ static เสมอ จึงเล่นได้ทันทีและไม่พึ่งเน็ตหน้างาน

## เริ่มใช้งาน

```bash
npm ci
npm run gen:audio   # render เสียงลง public/audio (ไฟล์ commit ไว้แล้ว รันซ้ำเมื่อแก้คำศัพท์)
npm run dev
```

เปิด [http://localhost:3000](http://localhost:3000) แล้วอนุญาตให้ใช้ไมโครโฟน

### API key (ไม่ใส่ก็เล่นได้)

```bash
export OPENAI_API_KEY=...        # เปิดโมเดลเสียงของนุ้ย
export IAPP_API_KEY=...          # เปิด iApp Chinese ASR
export IAPP_CHILD_AUDIO_PROCESSING_APPROVED=true # เปิด iApp Chinese ASR หลังผ่าน child-data review
export AI_GATEWAY_API_KEY=...    # เปิดให้ Grok 4.6 แต่งคำพูดของนุ้ยเอง
```

ถ้าไม่มี `OPENAI_API_KEY` เสียงไทยจะใช้ไฟล์ที่ render ไว้ ส่วน server ASR
ต้องมีทั้ง `IAPP_API_KEY` และ `IAPP_CHILD_AUDIO_PROCESSING_APPROVED=true` ถ้ายังไม่เปิด flag
แอปจะถอยไปใช้ browser ASR หรือโหมดฝึกพูด โดยไม่ส่งเสียงเด็กออกจากแอป
และถ้าไม่มี
`AI_GATEWAY_API_KEY` นุ้ยจะพูดจากคลังประโยคใน `app/lib/nuiLines.ts` แทน

ห้ามเปิด approval flag จนกว่าจะตรวจสัญญาผู้ให้บริการ การเก็บรักษา/ลบข้อมูล
ขั้นตอนขอความยินยอมจากผู้ปกครอง และกฎหมายคุ้มครองข้อมูลเด็กที่เกี่ยวข้องแล้ว

หลังใส่ key แล้วให้รัน `npm run spike` ก่อนเสมอ มันจะทดสอบทั้ง OpenAI voice
model และสังเคราะห์เสียงจีนจริงส่งเข้า iApp ASR เพื่อยืนยันว่า
`extractTranscript` ใน `app/lib/providers.ts` อ่าน response ได้ถูกต้อง จากนั้นรัน
`npm run gen:audio` ซ้ำเพื่อให้คลังเสียงไทยใช้เสียงโมเดลเดียวกับ runtime

## คำสั่ง

| คำสั่ง | หน้าที่ |
| --- | --- |
| `npm run dev` | dev server ที่พอร์ต 3000 |
| `npm run build` | production build |
| `npm test` | unit test ของ logic ตัดสินคำตอบและ WAV encoder |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run gen:audio` | render เสียงจีนและไทยทั้งหมดลง `public/audio/` |
| `npm run spike` | ยิงทดสอบ iApp ASR / OpenAI voice model / Grok 4.6 ด้วย key จริง |

## การตัดสินคำตอบ

`app/lib/match.ts` ให้ผลสามระดับ ผ่อนปรนโดยตั้งใจ เพราะผู้เรียนคือเด็กไทย
ไม่ใช่เจ้าของภาษา

- **correct** — เจอตัวอักษรเป้าหมาย หรือพินอินพร้อมวรรณยุกต์ตรงกัน
- **close** — พยางค์เดียวกันแต่วรรณยุกต์เพี้ยน หรือสระต่างกันไม่เกินหนึ่งตัว
  โดยพยัญชนะต้นต้องตรง (เช่น 猫 ออกมาเป็น 喵)
- **miss** — คนละคำ

พยัญชนะต้นต้องตรงเสมอ ไม่งั้นคำที่ไม่เกี่ยวกันเลยอย่าง 好 จะกลายเป็น
"เกือบถูก" ของ 猫 ปรับความเข้มงวดได้ที่ `CLOSE_RIME_DISTANCE`

## โครงสร้าง

```
app/
  page.tsx                  state machine ของบทสนทนา
  components/NuiCow.tsx     วัว SVG 5 อารมณ์ ปากขยับตามความดังเสียง
  lib/audioEngine.ts        AudioContext เดียวของแอป: อัด เล่น และถอยชั้นเสียง
  lib/voice-provider.ts     adapter ของ iApp Chinese ASR และ OpenAI native voice model
  lib/audio-upload.ts       จำกัดขนาด ชนิดไฟล์ และตรวจ WAV header
  lib/api-security.ts       same-origin, rate limit และ no-store response
  lib/match.ts              ตัดสินคำตอบสามระดับ
  lib/curriculum.ts         ชุดคำปิด 12 คำ
  lib/nuiLines.ts           คลังประโยคไทยที่ render ไว้ล่วงหน้าได้
  api/listen                เสียงหรือข้อความ เข้าไปตัดสิน
  api/say                   ข้อความไทย เข้า voice model ออกมาเป็น WAV เสียงนุ้ย
  api/chat                  ผลการตอบ เข้า Grok 4.6 ออกมาเป็นคำพูดของนุ้ย
scripts/generate-audio.ts   render เสียงทั้งหมดลง public/audio
scripts/spike.ts            ทดสอบบริการที่ต้องใช้ key
```
