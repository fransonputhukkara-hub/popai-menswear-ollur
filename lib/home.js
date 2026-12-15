export const defaults={
  motion:'on',
  notesTitle:'Style notes',
  note1Photo:'/assets/notes-checks.webp',note1Title:'Open checks',note1Group:'checks',
  note1Body:'Leave a checked shirt open over a plain white tee. Pick the darkest shade in the check for your trousers.',
  note2Photo:'/assets/notes-denim.webp',note2Title:'Double denim',note2Group:'denim',
  note2Body:'Pair a washed denim shirt with darker jeans. Turn the cuffs back once to show the lighter weave inside.',
  note3Photo:'/assets/notes-prints.webp',note3Title:'One bold print',note3Group:'prints',
  note3Body:'Let a printed shirt take the lead. Wear it loose over plain trousers and keep the collar open.',
  fitTitle:'Find your fit',fitIntro:'Lay a shirt that fits you flat, button it up and smooth out the fabric. Select a measurement to see where to start.',
  fit1:'Measure straight across the front from one underarm seam to the other. This is the flat width, half the chest circumference.',
  fit2:'Measure straight across the back between the two points where the sleeves meet the shoulder seams.',
  fit3:'Start beside the collar at the highest point of the shoulder and measure down to the front hem.',
  visitTitle:'See you in Ollur'
}
export const photoKeys=['note1Photo','note2Photo','note3Photo']
export function homeContent(doc){
  return {...doc,home:{...defaults,...doc.home}}
}
