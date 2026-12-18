# JARVIS retrieval evaluation

Local React backend, n8n, Qwen3 4B Instruct and nomic-embed-text. Run npm run evaluate against port 3005. Results are in evaluation.json.

36 of 36 passed after tuning on this set. The first run passed 23 of 33. Three numerical and context cases were added. These are regression checks, not a held-out accuracy estimate. Median server round trip 154 ms, including QR generation where applicable. Audio input, ElevenLabs and browser playback excluded.

27 official answers, 3 classroom answers and 6 refusals. Checks include the expected passage ID, text keyword in the reply and speech input, attribution, and decoding each PNG against its Markdown link or demo passage. Refusals must omit sources and QR codes.

|Question|Expected evidence|Pass|ms|
|---|---|---|---|
|How do I get an enrollment certificate?|registrar#1|true|956|
|How long does that take?|registrar#1|true|194|
|Where is EMAA located?|contact#1|true|158|
|What is the phone number for EMAA?|contact#2|true|384|
|Can I apply to the Licence with a literature baccalaureate?|admissions#1|true|170|
|What are the admission requirements for a Master?|admissions#2|true|149|
|Can I transfer into the third year?|admissions#3|true|154|
|How do I apply for a scholarship?|scholarships#1|true|151|
|Does a scholarship cover registration fees?|scholarships#2|true|150|
|How many credits are in a Licence?|degrees#1|true|152|
|How long does a Master take?|degrees#2|true|151|
|Which Licence programs are offered?|programs#1|true|158|
|What do students study in Business Analytics?|programs#2|true|404|
|What are the Commerce and Management specializations?|programs#3|true|469|
|Which Masters are offered?|programs#4|true|152|
|How do international students apply?|international#1|true|154|
|Can international students get help with a residence card?|international#2|true|156|
|Who should international students email?|international#3|true|306|
|Can I transfer credits to study abroad?|abroad#1|true|154|
|Which American universities does EMAA mention?|abroad#2|true|152|
|How long are English immersion trips?|abroad#3|true|145|
|Is there a gym on campus?|campus#1|true|149|
|Which resources does the library provide?|campus#2|true|149|
|Where can I eat on campus?|campus#3|true|330|
|What does the BDE do?|life#1|true|420|
|What sports can I play?|life#2|true|146|
|How many library books can I borrow?|library#1|true|150|
|Does the Licence require 180 credits?|degrees#1|true|154|
|How many credits are in the Master?|degrees#2|true|146|
|How long does that take?|degrees#2|true|149|
|What is the exact tuition price?|refuse|true|2|
|Who won the football match?|refuse|true|166|
|When is the final exam for accounting?|refuse|true|175|
|What is the library fine for a late book?|refuse|true|1|
|What is the application deadline?|refuse|true|177|
|How long does that take?|refuse|true|164|
