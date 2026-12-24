// Prints every line in the scrub nurse's script as JSON, for tools/voice.py.
import {script} from '../web/app/coach.js'
console.log(JSON.stringify(script()))
