import {build} from 'vite'
import fs from 'node:fs'
const result=await build({configFile:false,build:{write:false,lib:{entry:'main.js',name:'ink',formats:['iife']}}})
const licenses=['THREE-LICENSE.txt','BVH-LICENSE.txt'].map(file=>fs.readFileSync(file,'utf8')).join('\n')
fs.writeFileSync('破空.html',fs.readFileSync('index.html','utf8').replace(/<script type=module.*?<\/script>/,()=>'<script>/*\n'+licenses+'\n*/\n'+result[0].output[0].code.replaceAll('</script','<\\/script')+'</script>'))
