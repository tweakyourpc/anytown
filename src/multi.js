import Peer from 'peerjs'
import {Group} from 'three'
import {personMesh} from './people.js'
import {vehicleMesh} from './vehicles.js'
import {levelOf} from './elevation.js'
import {clamp} from './math.js'

// Live-world presence over PeerJS (WebRTC; the free PeerJS cloud broker
// only introduces peers, media/data flows direct). GitHub Pages is static
// so it cannot host this itself. Topology is a star: the first player to
// join hosts and relays positions/chat between guests. Hard cap MAX
// players (host + 5): the 7th arrival is told the world is full and plays
// single-player instead. Each client still simulates its own world; only
// avatars, vehicles and chat are synced, and only within the same district.
export const MAX_PLAYERS=6
const HOST_ID='anytown-live-v1'
const COLORS=['#b43b25','#3f6fb5','#4a7d4f','#c8962c','#7a4a8c','#2a8a9c']

export class Multi{
  constructor(scene,mat,book,cb={}){
    this.scene=scene;this.mat=mat;this.book=book;this.cb=cb
    this.peer=null;this.state='off';this.name='Traveler';this.worldId=null
    this.conn=null;this.guests=new Map();this.ghosts=new Map()
    this.sendT=0;this.chatLog=[];this.rosterNames=[]
  }
  get count(){return this.state==='hosting'?1+this.guests.size:this.state==='guest'?1+this.ghosts.size+ (this.hostName?1:0):0}
  statusText(){
    if(this.state==='off')return 'Live world is off — you are playing single-player.'
    if(this.state==='full')return `Live world is full (${MAX_PLAYERS}/${MAX_PLAYERS}) — you are in a single-player town instead.`
    return `Live world ${this.state==='hosting'?'hosted by you':'connected'} · ${this.count}/${MAX_PLAYERS} players${this.rosterNames.length?': '+this.rosterNames.join(', '):''}`
  }
  logChat(name,text){
    this.chatLog.push({name,text});if(this.chatLog.length>60)this.chatLog.shift()
    this.cb.onChat?.(name,text)
  }
  chat(text){
    if(!text?.trim()||this.state==='off'||this.state==='full')return
    const msg={t:'chat',name:this.name,text:text.trim().slice(0,200)}
    this.logChat(this.name,msg.text)
    if(this.state==='hosting')for(const c of this.guests.values())c.conn.send(msg)
    else this.conn?.send(msg)
  }
  join(name){
    this.name=name||'Traveler'
    return new Promise(resolve=>{
      let settled=false
      const hostId=HOST_ID
      const tryGuest=()=>{
        if(settled)return;settled=true
        try{hostPeer.destroy()}catch{}
        this.joinAsGuest().then(resolve)
      }
      const hostPeer=new Peer(hostId)
      hostPeer.on('open',()=>{
        if(settled)return;settled=true
        this.peer=hostPeer;this.state='hosting'
        hostPeer.on('connection',c=>this.onGuest(c))
        hostPeer.on('disconnected',()=>{try{hostPeer.reconnect()}catch{}})
        this.cb.onStatus?.(this.statusText())
        resolve('hosting')
      })
      hostPeer.on('error',e=>{if(e.type==='unavailable-id')tryGuest()})
      setTimeout(tryGuest,7000)
    })
  }
  async joinAsGuest(){
    return new Promise(resolve=>{
      const peer=new Peer();this.peer=peer
      peer.on('open',()=>{
        const conn=peer.connect(HOST_ID,{reliable:true})
        this.conn=conn
        let done=false
        const finish=result=>{
          if(done)return;done=true
          resolve(result)
        }
        conn.on('open',()=>{
          conn.send({t:'hello',name:this.name})
          setTimeout(()=>{if(!done){this.state='off';finish('off')}},6000)
        })
        conn.on('data',d=>this.onGuestData(d,'host'))
        conn.on('close',()=>{if(this.state==='guest'){this.state='off';this.clearGhosts();this.cb.onStatus?.('Live world disconnected — single-player.')}})
        conn.on('error',()=>finish('off'))
        this._accept=kind=>{
          if(kind==='full'){this.state='full';this.cb.onStatus?.(this.statusText());finish('full')}
          else if(kind==='accept'){this.state='guest';this.cb.onStatus?.(this.statusText());finish('guest')}
        }
      })
      peer.on('error',()=>{this.state='off';resolve('off')})
    })
  }
  onGuest(conn){
    conn.on('open',()=>{
      conn.on('data',d=>this.onHostData(conn,d))
      conn.on('close',()=>{
        const g=this.guests.get(conn.peer)
        this.guests.delete(conn.peer)
        if(g)this.broadcast({t:'bye',id:conn.peer})
        this.refreshRoster()
      })
    })
  }
  onHostData(conn,d){
    if(d.t==='hello'){
      if(this.guests.size>=MAX_PLAYERS-1){
        setTimeout(()=>{try{conn.send({t:'full'});setTimeout(()=>conn.close(),250)}catch{}},50)
        return
      }
      const color=COLORS[(this.guests.size+1)%COLORS.length]
      this.guests.set(conn.peer,{conn,name:d.name,color})
      conn.send({t:'accept',hostName:this.name,peers:[...this.guests.values()].map(g=>g.name)})
      this.broadcast({t:'roster',peers:[...this.guests.values()].map(g=>g.name)},conn)
      this.refreshRoster()
      return
    }
    if(d.t==='pos'){
      this.upsertGhost(conn.peer,d)
      this.broadcast({...d,from:conn.peer},conn)
    }else if(d.t==='chat'){
      this.logChat(d.name,d.text)
      this.broadcast(d,conn)
    }
  }
  onGuestData(d,from){
    if(d.t==='accept'){
      this.hostName=d.hostName
      this.rosterNames=[d.hostName,...(d.peers||[]).filter(n=>n!==this.name)]
      this.upsertGhost('host',{name:d.hostName})
      this._accept?.('accept')
    }else if(d.t==='full'){
      this._accept?.('full')
    }else if(d.t==='roster'){
      this.rosterNames=[this.hostName,...(d.peers||[])].filter(Boolean)
      this.cb.onStatus?.(this.statusText())
    }else if(d.t==='pos'){
      this.upsertGhost(d.from||from,d)
    }else if(d.t==='bye'){
      this.removeGhost(d.id)
    }else if(d.t==='chat'){
      this.logChat(d.name,d.text)
    }
  }
  broadcast(msg,except){
    for(const g of this.guests.values())if(g.conn!==except?.conn)try{g.conn.send(msg)}catch{}
  }
  refreshRoster(){
    this.rosterNames=[...this.guests.values()].map(g=>g.name)
    this.cb.onStatus?.(this.statusText())
  }
  upsertGhost(id,d){
    let g=this.ghosts.get(id)
    if(!g){
      const person=personMesh({id:'ghost-'+id,player:false},this.mat,true)
      const group=new Group();group.add(person)
      this.scene.add(group)
      g={id,name:d.name||'Traveler',person,group,vehicle:null,vehicleType:null,x:d.x||0,z:d.z||0,yaw:d.yaw||0,tx:d.x||0,tz:d.z||0,tyaw:d.yaw||0,world:d.world,phase:Math.random()*6}
      this.ghosts.set(id,g)
    }
    if(d.name)g.name=d.name
    if(d.world!==undefined)g.world=d.world
    if(Number.isFinite(d.x)){g.tx=d.x;g.tz=d.z;g.tyaw=d.yaw||0}
    if(d.vehicle&&d.vehicle.type!==g.vehicleType){
      if(g.vehicle){g.group.remove(g.vehicle);g.vehicle=null}
      g.vehicleType=d.vehicle.type
      g.vehicleObj={type:d.vehicle.type,x:d.vehicle.x,z:d.vehicle.z,yaw:d.vehicle.yaw,color:d.vehicle.color||'#888888',condition:1}
      g.vehicle=vehicleMesh(g.vehicleObj,this.mat,this.book,false)
      g.vehicle.visible=false
      g.group.add(g.vehicle)
    }else if(!d.vehicle&&g.vehicleType){
      g.vehicleType=null
    }
    g.lastVehicle=d.vehicle||null
  }
  removeGhost(id){
    const g=this.ghosts.get(id);if(!g)return
    this.scene.remove(g.group)
    this.ghosts.delete(id)
  }
  clearGhosts(){for(const id of [...this.ghosts.keys()])this.removeGhost(id)}
  leave(){
    try{this.peer?.destroy()}catch{}
    this.peer=null;this.conn=null;this.guests.clear();this.clearGhosts()
    this.state='off';this.hostName=null;this.rosterNames=[]
    this.cb.onStatus?.(this.statusText())
  }
  sendPos(game){
    const f=game.focus,v=game.vehicle
    const msg={t:'pos',name:this.name,world:game.world.id,x:f.x,z:f.z,yaw:f.yaw||0,
      vehicle:v&&!v.animal?{type:v.type,x:v.x,z:v.z,yaw:v.yaw,color:v.color}:null}
    if(this.state==='hosting')this.broadcast(msg)
    else this.conn?.send(msg)
  }
  update(game,dt){
    if(!this.peer||this.state==='off'||this.state==='full')return
    this.sendT-=dt
    if(this.sendT<=0){this.sendT=.1;this.sendPos(game)}
    const world=game.world
    for(const g of this.ghosts.values()){
      const sameWorld=g.world===world.id&&!game.transit
      g.group.visible=sameWorld
      if(!sameWorld)continue
      const k=clamp(dt*9,0,1)
      g.x+=(g.tx-g.x)*k;g.z+=(g.tz-g.z)*k
      let dy=((g.tyaw-g.yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI
      g.yaw+=dy*clamp(dt*8,0,1)
      const speed=Math.hypot(g.tx-g.x,g.tz-g.z)
      const inVehicle=!!g.lastVehicle
      g.person.visible=!inVehicle
      if(inVehicle&&g.vehicle){
        g.vehicle.visible=true
        Object.assign(g.vehicleObj,{x:g.x,z:g.z,yaw:g.yaw})
        const y=levelOf(world,g.vehicleObj)
        g.vehicle.position.set(g.x,y+.036,g.z)
        g.vehicle.rotation.order='YXZ';g.vehicle.rotation.y=g.yaw
        g.vehicle.userData.pose?.(game.time)
        g.group.position.set(0,0,0)
      }else{
        if(g.vehicle)g.vehicle.visible=false
        const p={x:g.x,z:g.z,yaw:g.yaw,deck:0}
        g.group.position.set(0,0,0)
        g.person.position.set(g.x,levelOf(world,p),g.z)
        g.person.rotation.order='YXZ';g.person.rotation.y=g.yaw
        g.phase+=dt*(speed>.4?speed*2.2:0)
        g.person.userData.pose?.(g.phase)
      }
    }
  }
}
