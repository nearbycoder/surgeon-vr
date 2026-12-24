// Each species has a physical scale, base pulse, coat colour and portrait cell.
// The six body plans choose the surrounding skeleton, silhouette and attachments.
export const species = [
  ['humanoid', 'Near-human', 1, 74, 'c89277', 0],
  ['zombie', 'Undead', 0.95, 34, '7e9b70', 1],
  ['alien', 'Extraterrestrial', 0.89, 116, '6499b2', 2],
  ['robot', 'Automaton', 1.04, 60, 'b9ced3', 3],
  ['beast', 'Monster', 1.18, 92, 'be6840', 4],
  ['wraith', 'Apparition', 0.93, 48, 'a383bc', 5]
].map(([key,name,scale,bpm,skin,portrait],id)=>({id,key,name,scale,bpm,skin,portrait}))

// The layout is read from the head end, left to right, in three rows.
export const regions = {
  chest: 'lung heart lung bone valve bone liver gut kidney',
  belly: 'liver stomach liver kidney gut kidney gut gut gut',
  skull: 'brain brain brain brain growth brain eye nerve eye',
  limb: 'bone nerve bone bone bone bone nerve bone nerve',
  face: 'brain nerve brain eye tooth eye tooth tooth tooth',
  core: 'coil battery coil gear valve gear coil chip gear'
}

// An anatomical item binds a label to a geometry, contact radius in mm, mass in g,
// elastic response, and colour. A value of zero for elasticity gives a rigid part.
export const parts = [
  ['heart','heart','heart',54,185,1.05,'be162b'],
  ['brain','brain lobe','brain',56,195,1.42,'e48382'],
  ['lung','lung','lung',51,110,1.23,'db5a67'],
  ['liver','liver','liver',53,217,0.8,'942839'],
  ['kidney','kidney','kidney',44,96,0.87,'b62c36'],
  ['stomach','stomach','stomach',56,148,1.24,'e98779'],
  ['eye','eyeball','eye',41,64,0.68,'efe0c5'],
  ['gut','intestinal knot','gut',54,113,1.20,'d46b6c'],
  ['bone','bone','bone',47,186,0,'efddaa'],
  ['stone','gallstone','stone',33,91,0,'daa536'],
  ['slug','rent-free slug','slug',42,86,1.62,'9abb43'],
  ['battery','battery','battery',42,229,0,'2d565d'],
  ['gear','gear','gear',45,235,0,'cca050'],
  ['chip','control chip','chip',42,42,0,'147c71'],
  ['tooth','tooth','tooth',36,74,0,'efe4bc'],
  ['growth','rogue growth','growth',52,105,1.69,'863051'],
  ['nova','star heart','heart',49,79,1.46,'813cbd'],
  ['duck','rubber duck','duck',46,31,0.77,'ffcc22'],
  ['fork','salad fork','fork',43,56,0,'c4d6de'],
  ['mug','coffee mug','mug',44,169,0,'f2e9c9'],
  ['key','front door key','key',39,35,0,'f4b936'],
  ['toaster','toaster','toaster',48,295,0,'8db0bf'],
  ['remote','TV remote','remote',43,87,0,'263842'],
  ['bulb','light bulb','bulb',43,72,0,'ffbd4d'],
  ['clock','alarm clock','clock',47,188,0,'d53032'],
  ['fish','goldfish','fish',41,49,0.92,'ff8435'],
  ['nerve','nerve bundle','nerve',43,45,1.14,'cc7141'],
  ['tentacle','wandering tentacle','tentacle',48,105,1.54,'9766d6'],
  ['coil','power coil','coil',42,155,0,'df7833'],
  ['shard','glass splinter','shard',36,46,0,'73d1d7'],
  ['valve','valve','valve',39,105,0,'b85844'],
  ['pearl','echo pearl','stone',36,69,0.88,'72e7d9'],
  ['servo','bionic joint','gear',48,240,0,'46a58e'],
  ['second','auxiliary heart','heart',46,125,1.15,'e13952'],
  ['spore','brain spore','growth',47,83,1.51,'b1bf35'],
  ['relic','haunted crown','tooth',46,96,0,'efab42']
].map(([key,name,shape,radius,mass,softness,color],id)=>({id,key,name,shape,radius,mass,softness,color}))

// The first referral in each pair is routine. The second pays more and
// occupies the assigned team for longer. Slots stay stable across saves.
const referrals = [
  ['Return runaway appendix','Evict the vending machine from Exam 2'],
  ['Reassemble the crash dummy','Sort a skeleton delivery by owner'],
  ['Identify a mysterious rattle','Recover the cutlery for tonight’s banquet'],
  ['Reset a patient’s déjà vu','Reset a patient’s déjà vu, again'],
  ['Sign a second death certificate','Mediate a dispute over a shared arm'],
  ['Clear a jammed smile actuator','Remove subscription ads from a spleen'],
  ['Translate a patient’s second pulse','Separate two mutually insured hosts'],
  ['Release a haunted wheelchair','Find out who keeps breathing in the walls']
]
export const wards = [
  ['Intake', 'St. Mercy’s', 'Your first job comes with an unpaid lunch break and a very paid insurance premium.', 'clinic', 'General'],
  ['Crash Cart', 'Trauma Center', 'Rebuild the skeleton before the rest of the patient notices.', 'trauma', 'Orthopedics'],
  ['Lost & Found', 'Digestive Services', 'We return everything you swallow. Identification required.', 'clinic', 'Extraction'],
  ['Head Office', 'Neurology', 'Memory refunds are available if you can remember your order number.', 'lab', 'Neurology'],
  ['Graveyard Shift', 'Reanimation', 'Our longest waiting list is six feet deep.', 'morgue', 'Undead care'],
  ['Warranty Void', 'Cybernetics', 'We accept most insurers and several kinds of charging cable.', 'lab', 'Engineering'],
  ['First Contact', 'Offworld Medicine', 'Three hearts. Nine lungs. One extremely complicated claim.', 'orbit', 'Xenobiology'],
  ['After Hours', 'Containment', 'The room is haunted. The equipment is leased. Try to save both.', 'crypt', 'Occult surgery']
].map(([name,department,blurb,room,specialty],id)=>({id,name,department,blurb,room,specialty,referrals:referrals[id]||['Triage the waiting room','Host a surprise inspection']}))

