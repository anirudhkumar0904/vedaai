'use client';
import Workspace from '@/components/Workspace';
import type { Result } from '@/lib/types';

const sheet =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="820" height="1080">
  <rect width="820" height="1080" fill="#fdfdfb"/>
  ${Array.from({length: 30}, (_,i)=>`<line x1="60" y1="${60+i*34}" x2="780" y2="${60+i*34}" stroke="#dfe6ef" stroke-width="1"/>`).join('')}
  <line x1="86" y1="0" x2="86" y2="1080" stroke="#f0a0a0" stroke-width="1.5"/>
  <text x="100" y="88" font-family="Georgia" font-size="19" fill="#22357a">Q1.  Photosynthesis is the process used by</text>
  <text x="150" y="122" font-family="Georgia" font-size="19" fill="#22357a">green plants to convert light energy into</text>
  <text x="150" y="156" font-family="Georgia" font-size="19" fill="#22357a">chemical energy.</text>
  <text x="100" y="360" font-family="Georgia" font-size="19" fill="#22357a">Q2.  The process mainly occurs in the</text>
  <text x="150" y="394" font-family="Georgia" font-size="19" fill="#22357a">chloroplast of the plant cell. It has</text>
  <text x="150" y="428" font-family="Georgia" font-size="19" fill="#22357a">two main stages:</text>
  <text x="150" y="462" font-family="Georgia" font-size="19" fill="#22357a">1. Light reaction — Captures light energy.</text>
  <text x="150" y="496" font-family="Georgia" font-size="19" fill="#22357a">2. Dark reaction — Uses energy to make glucose.</text>
  <text x="100" y="700" font-family="Georgia" font-size="19" fill="#22357a">rough working — 6CO2 + 6H2O</text>
</svg>`);

const result: Result = {
  questions: [
    { id:'q1', number:'1', parent:null, section:null, text:'Which of the following organelles is primarily involved in photosynthesis?', marks:2, page:1 },
    { id:'q2', number:'2', parent:null, section:null, text:'Which blood vessel carries blood away from the heart?', marks:2, page:1 },
    { id:'q3', number:'3', parent:null, section:null, text:'Explain the role of chloroplasts in photosynthesis, naming the main pigments involved and briefly outlining the two major stages of the process.', marks:2, page:1 },
    { id:'q4', number:'4', parent:null, section:null, text:'Describe the flow of blood through the human heart starting from the right atrium and ending at the aorta; include the names of valves crossed.', marks:2, page:1 },
    { id:'q5', number:'5', parent:null, section:null, text:'Draw a labelled diagram of an alveolus showing capillaries and air space (label alveolar sac, capillary, and direction of gas exchange).', marks:2, page:2 },
    { id:'q6', number:'11 (a)', parent:'11', section:null, text:'A diagram shows two potted plants — Plant A in bright light with broad green leaves, Plant B kept in dim light with pale, elongated leaves.', marks:2, page:2 },
    { id:'q7', number:'11 (b)', parent:'11', section:null, text:'Suggest one practical measure to help Plant B recover.', marks:3, page:2 },
  ],
  answers: [
    { id:'a1', writtenLabel:'Q1', questionId:'q1', text:'Photosynthesis is the process used by green plants to convert light energy into chemical energy.', regions:[{page:1,x:11,y:5.5,w:78,h:11}], confidence:0.94, matchReason:'labelled Q1' },
    { id:'a2', writtenLabel:'Q2', questionId:'q3', text:'The process mainly occurs in the chloroplast of the plant cell. It has two main stages: 1. Light reaction. 2. Dark reaction.', regions:[{page:1,x:11,y:31,w:78,h:17}], confidence:0.88, matchReason:'labelled Q2' },
    { id:'a3', writtenLabel:null, questionId:null, text:'rough working — 6CO2 + 6H2O', regions:[{page:1,x:11,y:62,w:44,h:5}], confidence:0.4, matchReason:'rough working, no matching question' },
  ],
  grades: [
    { questionId:'q1', status:'correct', awarded:2, max:2, feedback:'Excellent work! You correctly identified the chloroplast as the organelle responsible for photosynthesis. Keep it up!' },
    { questionId:'q2', status:'unanswered', awarded:0, max:2, feedback:'Not attempted.' },
    { questionId:'q3', status:'correct', awarded:2, max:2, feedback:'Both stages named correctly, though the pigments were not mentioned.' },
    { questionId:'q4', status:'unanswered', awarded:0, max:2, feedback:'Not attempted.' },
    { questionId:'q5', status:'unanswered', awarded:0, max:2, feedback:'Not attempted.' },
    { questionId:'q6', status:'partial', awarded:1, max:2, feedback:'Identified the light difference but did not link it to chlorophyll production.' },
    { questionId:'q7', status:'unanswered', awarded:0, max:3, feedback:'Not attempted.' },
  ],
  overall: { awarded:5, max:15, answered:3, unanswered:4, summary:'Strong on the photosynthesis material — the two-stage process is well understood. Circulatory system questions were skipped entirely and should be retaught before the next assessment.' },
  questionPages: [],
  answerPages: [{ page:1, dataUrl: sheet, width:820, height:1080 }, { page:2, dataUrl: sheet, width:820, height:1080 }],
};

export default function Preview() {
  return <Workspace result={result} onReset={() => {}} autoSave={false} />;
}
