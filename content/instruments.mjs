// IDs are append-only. Weight is in kg, followed by pulse strength and milliseconds.
export const instruments = [
  ['Scalpel', 'No. 13', 'trace', 0.045, 0.30, 28, 'Draw along the cut line. A second pass opens the split wider.', 'Very sharp. The last owner is still looking for his thumb.'],
  ['Scissors', 'Snips', 'snip', 0.078, 0.41, 38, 'Squeeze and release at each highlighted tether.', 'Ideal for cutting ties with your previous employer.'],
  ['Forceps', 'Grip', 'lift', 0.064, 0.28, 32, 'Hold to grab. Drag the specimen to the red pan and let go.', 'Long reach. Questionable personal boundaries.'],
  ['Retractor', 'Spread', 'spread', 0.19, 0.52, 55, 'Pull from the incision to the marked edge and lock the jaws.', 'Keeps the incision open while you look up what it is.'],
  ['Bone saw', 'Saw', 'saw', 0.42, 0.82, 55, 'Hold and saw back and forth across the fracture.', 'Runs on rechargeable batteries and professional resentment.'],
  ['Drill', 'Drill', 'drill', 0.37, 0.58, 46, 'Hold on each socket. Lift off to cool the motor between holes.', 'Approved for use on most load-bearing skeletons.'],
  ['Suction', 'Vacuum', 'drain', 0.13, 0.21, 78, 'Hold over a pool. Sweep the nozzle to clear splashes and lower blood loss.', 'Please empty the tank before making soup.'],
  ['Stapler', 'Staple', 'staple', 0.21, 0.73, 43, 'Press once on each fastener, lifting between presses.', 'Also available from office supplies for a tenth of the price.'],
  ['Suture hook', 'Suture', 'sew', 0.035, 0.19, 22, 'Drag the thread through the lit eyes in order. You can lift and resume.', 'A little cross-stitch to round out a bad day.'],
  ['Defibrillator', 'Shock', 'pulse', 0.32, 1, 135, 'Hold on the target to charge. Release when the meter turns green.', 'A hard reboot for anything that used to have a pulse.'],
  ['Ultrasound', 'Scan', 'scan', 0.17, 0.16, 67, 'Sweep the probe across the highlighted zone to reveal what is hiding.', 'A window into the patient’s recent dietary decisions.'],
  ['Endoscope', 'Scope', 'scope', 0.115, 0.20, 28, 'Follow the lit tunnel with the camera to map the obstruction.', 'Every recording is automatically entered in our film festival.'],
  ['Robotic arm', 'Robot', 'implant', 0.55, 0.65, 82, 'Collect an implant from the blue tray, align it with the socket and release.', 'Employee of the month. Cannot be interviewed without legal counsel.'],
  ['Pulse laser', 'Laser', 'laser', 0.092, 0.36, 33, 'Trace the glowing border to seal the leak. Keep the beam inside the guide.', 'Do not point at the moon. We have already had one complaint.'],
  ['Plunger', 'Plunge', 'plunge', 0.24, 0.77, 99, 'Press onto the blockage, then yank toward the arrow to dislodge it.', 'Disinfected every leap year, whether it needs it or not.']
].map(([name, short, action, kg, pulse, ms, guide, pitch], id) => ({ id, name, short, action, kg, pulse, ms, guide, pitch }))

// The first 15 actions have matching instrument IDs. Further actions reuse a tool.
export const actions = [
  ['trace', 'Open the seam', 'Drag the scalpel along the dashed line.'],
  ['snip', 'Cut the tethers', 'Click each tether separately to snip it.'],
  ['lift', 'Extract', 'Hold the target, move it into the red pan on the right and release.'],
  ['spread', 'Open the flaps', 'Drag from the center toward the arrow.'],
  ['saw', 'Break the casing', 'Saw back and forth through the marked line.'],
  ['drill', 'Bore the sockets', 'Hold over each ring. Release between holes to cool the drill.'],
  ['drain', 'Clear the spill', 'Hold suction over the pool until the field clears.'],
  ['staple', 'Fasten the patch', 'Click each staple point separately.'],
  ['sew', 'Stitch the seam', 'Hold and zigzag through the rings in order. Lift to pause.'],
  ['pulse', 'Restart', 'Hold to charge. Release in the green zone.'],
  ['scan', 'Scan for an anomaly', 'Sweep the scanner along the line to uncover the target.'],
  ['scope', 'Map the passage', 'Steer the camera along the lit bends.'],
  ['implant', 'Install', 'Drag the new part from the blue tray to the socket and release.'],
  ['laser', 'Seal the leak', 'Follow the bright outline with the laser.'],
  ['plunge', 'Unblock', 'Hold on the target and pull sharply toward the arrow.'],
  ['graft', 'Transplant', 'Use forceps to drag the donor from the blue tray into the socket.', 2],
  ['set', 'Align the fracture', 'Grip the loose fragment and drag it to its matching outline.', 2],
  ['close', 'Staple the seam', 'Press each clasp separately to close the flaps.', 7],
  ['flush', 'Vacuum the cavity', 'Pull the nozzle through every spill marker.', 6],
  ['trim', 'Carve away the growth', 'Follow the curved incision around the target.', 0]
].map(([key, label, hint, tool], id) => ({id, key, label, hint, tool: tool ?? id}))

