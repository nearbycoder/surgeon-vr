export const modes = [
  ['Career','Work your way from unpaid intern to hospital director. Keep your earnings and improve the hospital.','chart'],
  ['Emergency Room','A surprise admission with unstable vitals. Chain rescues for a longer shift.','pulse'],
  ['Sandbox Surgery','No checklist or death clock. Cut, transplant, throw and restock anything.','flask'],
  ['Trauma Center','Successive fracture and extraction calls. Each admission increases blood loss.','bone'],
  ['Alien Surgeon','Three eyes, a committee of hearts and absolutely no documentation.','alien'],
  ['Zombie Hospital','Operate on the recently deceased. Keep their inconvenient afterlives going.','skull'],
  ['Mad Scientist','Every graft gets a randomly engineered substitute. Expect extra hardware.','bolt'],
  ['Speed Surgery','Race a short operation clock. Perfect steps add precious seconds.','timer'],
  ['Blackout Surgery','Lights out. Follow the emergency lamps and reboot the grid.','bulb'],
  ['Chaos Mode','Low gravity, excitable organs and a new catastrophe every few seconds.','spark'],
  ['Daily Operations','One seeded case, one day. Everyone gets the same twists. Times reset at midnight UTC.','calendar'],
  ['Cooperative Surgery','Two players share a patient. Work side by side on one screen with two touch points or a keyboard and mouse.','team']
].map(([name,description,icon], id) => ({id,name,description,icon}))

// Per-level cost is base × (level + 1). Effects are applied by the Blood simulation.
export const shop = [
  ['Operating room','LED surgical rig','Widen the precision window and install brighter work lights.',360,3,0],
  ['Operating room','Auto-transfuser','Slow blood loss by 12% per level.',520,3,1],
  ['Instruments','Titanium kit','Lighter grips, faster motors and a quieter hand.',480,3,1],
  ['Instruments','Cryo drill','Double motor cooling and reduce heat buildup.',670,1,2],
  ['Instruments','Dual-action laser','Use the laser for cuts and snips as well as sealing leaks.',970,1,4],
  ['Staff','Nurse Clotilda','Tops up oxygen automatically when it runs low.',660,1,2],
  ['Staff','Dr. Sandman','Restores sedation before the next outburst.',730,1,3],
  ['Staff','Porter Geist','Resolves unattended incidents automatically. Each level speeds up response.',950,2,5],
  ['Research','Experimental laboratory','Open the lab and unlock experimental treatment research.',1150,1,5],
  ['Research','Artificial plasma','Recover extra blood when you use a reserve bag.',760,2,6],
  ['Research','Quantum sutures','Reduce the number of stitches needed for a strong seal.',1060,1,9],
  ['Facilities','Satellite theatres','Each new theatre earns an additional $85 per career discharge.',740,5,4],
  ['Facilities','Teaching hospital','Earn extra reputation and install the resident observation gallery.',1400,1,12],
  ['Facilities','Biomedical wing','Unlock powered substitutes for organ grafts using the robot arm.',2100,1,17],
  ['Wardrobe','Midnight scrubs','Unlock night-black gloves and gunmetal handles.',320,1,1],
  ['Wardrobe','Containment uniform','Unlock amber gloves and hazard-yellow instrument handles.',510,1,5],
  ['Wardrobe','Director’s kit','Unlock crimson gloves and polished brass equipment.',850,1,12]
].map(([category,name,description,price,max,needed],id)=>({id,category,name,description,price,max,needed}))

// An incident can be cleared by a station action. Some also react to a physical instrument.
export const incidents = [
  ['All clear',''],
  ['Grid failure','Reset the breaker to restore the lights.'],
  ['Instrument recall','Reset the breaker to bypass the manufacturer’s lock.'],
  ['Missing instrument','Recall the tool from under the table.'],
  ['Union break','Reboot the arm. It has joined a picket line.'],
  ['Mobile anatomy','Use gas to settle the migrating organs.'],
  ['Implant overload','Reset the breaker to stop the electrical bleed.'],
  ['Basement flood','Run suction to bail out the theatre.'],
  ['Billing audit','Stamp the invoice before accounting repossesses the bed.'],
  ['Poltergeist','Switch on the ghost trap before the organs float away.'],
  ['Alien reflex','Use oxygen to quiet the auxiliary hearts.'],
  ['Visiting hours','Lock the door. The family has brought cutlery.']
].map(([name,hint],id)=>({id,name,hint}))

export const rooms = [
  ['clinic','The charity ward','St. Mercy’s once won a grant for cleanliness. The certificate is under the stain.','2d989c','dce5d9'],
  ['trauma','Emergency bay','No appointment necessary. No time for introductions.','bd4537','d5e1dc'],
  ['lab','Sublevel nine','Sterile, refrigerated, and six zoning violations below ground.','45b2cb','72949f'],
  ['morgue','The cold room','Do not open any drawer that knocks back.','94b66b','809f8b'],
  ['orbit','Customs station','All unidentified fluids must be declared on arrival.','715ee0','9cabb9'],
  ['crypt','Containment','If the walls start breathing, put them on the waiting list.','c73b5e','87697e']
].map(([key,name,copy,accent,tile],id)=>({id,key,name,copy,accent,tile}))

