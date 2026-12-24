// Prints everything anybody says as JSON, for tools/voice.py.
import {script} from '../web/app/coach.js'
import {script as patients} from '../web/app/voices.js'
console.log(JSON.stringify({nurse:script(),patients:patients()}))
