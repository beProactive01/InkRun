import { buildWreckMasts } from './wreck-masts.js'
import { reefLandmarks } from './wild-archive.js'
import { mountainSites } from './wild-pass.js'
import {river, quarry, railway, waterworks, crater} from './wild-forge.js'

export function seabed(context){
  reefLandmarks(context)
  if(context.area===1)buildWreckMasts(context)
}

export function caldera(env){
  const decorate=[river,quarry,railway,waterworks,crater][env.area]
  decorate(env)
}

export function timberline(env){
  mountainSites(env)
}
