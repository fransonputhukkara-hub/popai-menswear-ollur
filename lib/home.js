export const defaults={
  motion:'on',
  notesTitle:'Style notes',
  note1Photo:'/assets/notes-checks.webp',note1Title:'Open checks',note1Group:'checks',
  note1Body:'Leave a checked shirt open over a plain white tee. Pick the darkest shade in the check for your trousers.',
  note2Photo:'/assets/notes-denim.webp',note2Title:'Double denim',note2Group:'denim',
  note2Body:'Pair a washed denim shirt with darker jeans. Turn the cuffs back once to show the lighter weave inside.',
  note3Photo:'/assets/notes-prints.webp',note3Title:'One bold print',note3Group:'prints',
  note3Body:'Let a printed shirt take the lead. Wear it loose over plain trousers and keep the collar open.',
  weekendPhoto:'/assets/off-duty.webp',weekendLabel:'The weekend edit',weekendTitle:'Off\nduty',
  facebookPhoto:'/assets/street-style.webp',facebookLabel:'The denim edit',facebookTitle:'Street\nstyle',
  visitTitle:'See you in Ollur'
}
export const photoKeys=['note1Photo','note2Photo','note3Photo','weekendPhoto','facebookPhoto']
export function homeContent(doc){
  return {...doc,home:{...defaults,...doc.home}}
}
