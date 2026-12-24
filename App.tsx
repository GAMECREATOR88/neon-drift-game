import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View, Text, Pressable, StyleSheet, useWindowDimensions, StatusBar,
  Platform, ScrollView
} from "react-native";
import { GlassView, isLiquidGlassAvailable, isGlassEffectAPIAvailable } from "expo-glass-effect";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";

type Obstacle = { x: number; w: number; h: number; passed: boolean };
type Orb = { x: number; y: number; taken: boolean };

const BG = "#050817";
const BLUE = "#55B7FF";
const PURPLE = "#9A7BFF";

function Glass({ children, style, interactive = false }: any) {
  const available = Platform.OS === "ios" && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
  if (available) return <GlassView isInteractive={interactive} glassEffectStyle="regular" style={[style, { borderRadius: 26 }]}>{children}</GlassView>;
  return <BlurView tint="dark" intensity={85} style={[style, styles.fallbackGlass]}>{children}</BlurView>;
}

function Game() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const groundY = Math.min(height * 0.69, 540);
  const playerX = width * 0.19;
  const [screen, setScreen] = useState<"home" | "game" | "settings" | "scores">("home");
  const [playing, setPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [orbs, setOrbs] = useState(0);
  const [muted, setMuted] = useState(false);
  const [vibration, setVibration] = useState(true);
  const [tick, setTick] = useState(0);
  const [playerY, setPlayerY] = useState(0);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [energy, setEnergy] = useState<Orb[]>([]);
  const [gameOver, setGameOver] = useState(false);
  const state = useRef({ y: 0, vy: 0, score: 0, speed: 5, obs: [] as Obstacle[], coins: [] as Orb[], frame: 0, alive: false, lastSpawn: 0, lastOrb: 0 });
  const jump = useCallback(() => {
    if (!state.current.alive) return;
    if (state.current.y >= -2) {
      state.current.vy = -14;
      if (vibration) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, [vibration]);

  const start = () => {
    state.current = { y: 0, vy: 0, score: 0, speed: 5, obs: [], coins: [], frame: 0, alive: true, lastSpawn: 0, lastOrb: 0 };
    setScore(0); setOrbs(0); setGameOver(false); setPlayerY(0); setObstacles([]); setEnergy([]);
    setScreen("game"); setPlaying(true);
  };

  useEffect(() => {
    if (screen !== "game" || !playing) return;
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      if (now - last > 16) {
        last = now;
        const s = state.current;
        if (s.alive) {
          s.frame++;
          s.vy += 0.72; s.y = Math.min(0, s.y + s.vy);
          if (s.y === 0) s.vy = 0;
          s.speed = Math.min(10, 5 + s.score / 220);
          if (s.frame - s.lastSpawn > Math.max(52, 100 - s.score / 12)) {
            s.obs.push({ x: width + 30, w: 28 + Math.random() * 20, h: 34 + Math.random() * 35, passed: false });
            s.lastSpawn = s.frame;
          }
          if (s.frame - s.lastOrb > 76) {
            s.coins.push({ x: width + 20, y: groundY - 95 - Math.random() * 95, taken: false });
            s.lastOrb = s.frame;
          }
          s.obs = s.obs.map(o => ({ ...o, x: o.x - s.speed })).filter(o => o.x > -70);
          s.coins = s.coins.map(c => ({ ...c, x: c.x - s.speed })).filter(c => c.x > -30 && !c.taken);
          const py = groundY - 48 + s.y;
          for (const o of s.obs) {
            if (o.x < playerX + 36 && o.x + o.w > playerX + 5 && py + 40 > groundY - o.h) {
              s.alive = false; setPlaying(false); setGameOver(true); setBest(b => Math.max(b, Math.floor(s.score))); break;
            }
            if (!o.passed && o.x + o.w < playerX) { o.passed = true; s.score += 5; }
          }
          s.coins = s.coins.map(c => {
            if (!c.taken && c.x < playerX + 38 && c.x > playerX - 12 && Math.abs(c.y - (py + 18)) < 55) {
              setOrbs(n => n + 1); return { ...c, taken: true };
            }
            return c;
          });
          s.score += 0.12;
          setScore(Math.floor(s.score)); setPlayerY(s.y);
          setObstacles([...s.obs]); setEnergy([...s.coins]);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [screen, playing, width, groundY, playerX]);

  const tab = (name: string, symbol: string, target: any) => (
    <Pressable onPress={() => { setScreen(target); setPlaying(false); }} style={styles.tab} accessibilityRole="button">
      <Text style={[styles.tabIcon, screen === target && styles.activeTab]}>{symbol}</Text>
      <Text style={[styles.tabText, screen === target && styles.activeTab]}>{name}</Text>
    </Pressable>
  );

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        <View><Text style={styles.eyebrow}>ARCADE / 001</Text><Text style={styles.brand}>NEON<Text style={{color: BLUE}}> DRIFT</Text></Text></View>
        <Pressable onPress={() => { setScreen("settings"); setPlaying(false); }} accessibilityLabel="Settings">
          <Glass interactive style={styles.gear}><Text style={{fontSize:25}}>⚙</Text></Glass>
        </Pressable>
      </View>

      {screen === "home" && <ScrollView contentContainerStyle={styles.homeContent}>
        <View style={styles.hero}>
          <Text style={styles.heroTag}>ENDLESS RUNNER</Text>
          <Text style={styles.heroTitle}>THE CITY{'\n'}NEVER SLEEPS.</Text>
          <Text style={styles.sub}>One jump. One more run. How far can you drift?</Text>
          <View style={styles.scene}>
            <View style={[styles.neonRing, {left: width*0.55}]} />
            <View style={[styles.player, {left: width*0.22}]}><View style={styles.playerCore}/></View>
            <View style={[styles.block, {left: width*0.68, height:70}]} />
            <View style={[styles.block, {left: width*0.84, height:110}]} />
            <View style={styles.orbPreview}/>
            <View style={styles.ground}/>
          </View>
        </View>
        <View style={styles.statsRow}>
          <Glass style={styles.stat}><Text style={styles.statLabel}>BEST SCORE</Text><Text style={styles.statValue}>{best.toLocaleString()}</Text></Glass>
          <Glass style={styles.stat}><Text style={styles.statLabel}>ENERGY ORBS</Text><Text style={styles.statValue}>{orbs}</Text></Glass>
        </View>
        <Pressable style={styles.playButton} onPress={start}><Text style={styles.playText}>▶   PLAY NOW</Text></Pressable>
        <Text style={styles.hint}>TAP ANYWHERE TO JUMP  ·  AVOID THE BARRIERS</Text>
      </ScrollView>}

      {screen === "game" && <Pressable style={styles.gameArea} onPress={jump}>
        <View style={styles.gameHeader}><Text style={styles.statLabel}>SCORE</Text><Text style={styles.score}>{score}</Text><Text style={styles.statLabel}>ORBS  {orbs}</Text></View>
        <View style={[styles.gameGround, {top: groundY}]} />
        <View style={[styles.player, {left: playerX, top: groundY - 48 + playerY}]}><View style={styles.playerCore}/></View>
        {obstacles.map((o,i)=><View key={i} style={[styles.obstacle,{left:o.x,top:groundY-o.h,width:o.w,height:o.h}]} />)}
        {energy.map((c,i)=><View key={i} style={[styles.orb,{left:c.x,top:c.y}]} />)}
        {!playing && <View style={styles.overlay}>
          <Glass style={styles.modal}>
            <Text style={styles.heroTag}>{gameOver ? "RUN COMPLETE" : "PAUSED"}</Text>
            <Text style={styles.modalTitle}>{gameOver ? "NICE RUN." : "READY?"}</Text>
            <Text style={styles.sub}>Score  {score}   ·   Best  {best}</Text>
            <Pressable style={styles.playButton} onPress={start}><Text style={styles.playText}>↻  {gameOver ? "PLAY AGAIN" : "START RUN"}</Text></Pressable>
            <Pressable onPress={()=>setScreen("home")}><Text style={styles.backText}>BACK TO HOME</Text></Pressable>
          </Glass>
        </View>}
        {playing && <View style={styles.tapHint}><Text style={styles.hint}>TAP TO JUMP</Text></View>}
      </Pressable>}

      {screen === "settings" && <View style={styles.panel}><Text style={styles.heroTag}>PREFERENCES</Text><Text style={styles.pageTitle}>Settings</Text>
        <Glass style={styles.settingRow}><Text style={styles.settingText}>Sound effects</Text><Pressable onPress={()=>setMuted(!muted)}><Text style={styles.settingValue}>{muted?"OFF":"ON"}</Text></Pressable></Glass>
        <Glass style={styles.settingRow}><Text style={styles.settingText}>Haptic feedback</Text><Pressable onPress={()=>setVibration(!vibration)}><Text style={styles.settingValue}>{vibration?"ON":"OFF"}</Text></Pressable></Glass>
        <Text style={styles.sub}>Liquid Glass uses the native iOS effect when available. Other platforms use a translucent blur fallback.</Text>
      </View>}

      {screen === "scores" && <View style={styles.panel}><Text style={styles.heroTag}>YOUR RECORDS</Text><Text style={styles.pageTitle}>High scores</Text><Glass style={styles.scoreCard}><Text style={styles.statLabel}>PERSONAL BEST</Text><Text style={styles.bigScore}>{best}</Text></Glass><Text style={styles.sub}>Your best score is tracked during this session.</Text></View>}

      <View style={[styles.bottomWrap,{paddingBottom:Math.max(insets.bottom,12)}]}>
        <Glass style={styles.bottomBar}>
          {tab("Home","⌂","home")}{tab("Scores","◈","scores")}
          <Pressable style={styles.centerTab} onPress={start}><View style={styles.plus}><Text style={{color:"#07101E",fontSize:28,fontWeight:"800"}}>▶</Text></View><Text style={styles.tabText}>Play</Text></Pressable>
          {tab("Settings","⚙","settings")}
        </Glass>
      </View>
    </View>
  );
}

export default function App() {
  return <SafeAreaProvider><Game /></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  root:{flex:1,backgroundColor:BG},
  top:{paddingHorizontal:24,paddingBottom:10,flexDirection:"row",justifyContent:"space-between",alignItems:"center"},
  eyebrow:{color:"#7F91B4",fontSize:10,fontWeight:"800",letterSpacing:3},
  brand:{color:"#F5F7FF",fontSize:23,fontWeight:"900",letterSpacing:1.5,marginTop:3},
  gear:{width:54,height:54,alignItems:"center",justifyContent:"center",borderRadius:27,backgroundColor:"rgba(60,135,255,0.2)",borderWidth:1,borderColor:"rgba(91,170,255,0.35)"},
  homeContent:{paddingHorizontal:22,paddingBottom:130,gap:18},
  hero:{paddingTop:20},
  heroTag:{color:BLUE,fontSize:11,fontWeight:"900",letterSpacing:3},
  heroTitle:{fontSize:39,lineHeight:43,color:"#F6F8FF",fontWeight:"900",letterSpacing:-1,marginTop:12},
  sub:{color:"#9BA8C3",fontSize:14,lineHeight:21,marginTop:9},
  scene:{height:210,marginTop:22,backgroundColor:"#0B1530",borderRadius:25,overflow:"hidden",borderWidth:1,borderColor:"#263A66"},
  ground:{position:"absolute",bottom:26,left:0,right:0,height:2,backgroundColor:"#4BBAFF",opacity:.8},
  player:{position:"absolute",width:38,height:38,borderRadius:12,backgroundColor:"#4DAFFF",alignItems:"center",justifyContent:"center",boxShadow:"0 0 18px rgba(57,160,255,0.7)"},
  playerCore:{width:15,height:15,borderRadius:6,backgroundColor:"#E9F8FF"},
  block:{position:"absolute",bottom:28,width:22,backgroundColor:"#8B70FF",borderRadius:5,borderWidth:1,borderColor:"#C5B8FF"},
  orbPreview:{position:"absolute",top:58,left:"48%",width:15,height:15,borderRadius:10,backgroundColor:"#7CFFF0",boxShadow:"0 0 20px #43FFE9"},
  neonRing:{position:"absolute",top:30,width:100,height:100,borderRadius:50,borderWidth:2,borderColor:"rgba(90,160,255,.25)"},
  statsRow:{flexDirection:"row",gap:12},
  stat:{flex:1,padding:17,borderRadius:20,backgroundColor:"rgba(255,255,255,0.04)",borderWidth:1,borderColor:"rgba(150,180,255,0.13)"},
  statLabel:{fontSize:10,color:"#8C9DBF",fontWeight:"800",letterSpacing:1.6},
  statValue:{color:"#F7FAFF",fontSize:25,fontWeight:"800",marginTop:7},
  playButton:{backgroundColor:"#57B5FF",borderRadius:18,paddingVertical:18,alignItems:"center",boxShadow:"0 5px 22px rgba(49,144,255,.25)"},
  playText:{color:"#041022",fontWeight:"900",fontSize:15,letterSpacing:1.5},
  hint:{fontSize:9,color:"#7183A7",fontWeight:"800",letterSpacing:1.5,textAlign:"center"},
  fallbackGlass:{backgroundColor:"rgba(28,38,61,0.76)",borderWidth:1,borderColor:"rgba(210,225,255,0.22)",overflow:"hidden"},
  bottomWrap:{position:"absolute",bottom:0,left:0,right:0,paddingHorizontal:18,paddingTop:10},
  bottomBar:{minHeight:76,borderRadius:38,flexDirection:"row",alignItems:"center",justifyContent:"space-around",paddingHorizontal:9,backgroundColor:"rgba(170,185,220,0.12)",borderWidth:1,borderColor:"rgba(220,230,255,0.22)"},
  tab:{flex:1,alignItems:"center",justifyContent:"center",gap:2,paddingVertical:8},
  tabIcon:{fontSize:25,color:"#EAF1FF"},
  tabText:{fontSize:10,color:"#D4DDF0",fontWeight:"600"},
  activeTab:{color:BLUE},
  centerTab:{width:68,alignItems:"center",gap:2,marginTop:-24},
  plus:{width:54,height:54,borderRadius:27,backgroundColor:BLUE,alignItems:"center",justifyContent:"center",borderWidth:4,borderColor:BG},
  panel:{paddingHorizontal:24,paddingTop:34,gap:17},
  pageTitle:{color:"#F7F9FF",fontSize:34,fontWeight:"900",marginBottom:8},
  settingRow:{padding:19,flexDirection:"row",justifyContent:"space-between",borderRadius:18,backgroundColor:"rgba(255,255,255,0.04)"},
  settingText:{color:"#F3F6FF",fontSize:15,fontWeight:"600"},
  settingValue:{color:BLUE,fontWeight:"900",letterSpacing:1},
  scoreCard:{padding:24,borderRadius:24,backgroundColor:"rgba(255,255,255,0.04)"},
  bigScore:{fontSize:48,color:"#fff",fontWeight:"900",marginTop:8},
  gameArea:{flex:1},
  gameHeader:{paddingHorizontal:24,paddingTop:12,flexDirection:"row",alignItems:"center",justifyContent:"space-between"},
  score:{color:"#fff",fontSize:34,fontWeight:"900"},
  gameGround:{position:"absolute",left:0,right:0,height:2,backgroundColor:"#54C3FF",opacity:.8},
  obstacle:{position:"absolute",backgroundColor:"#9C76FF",borderRadius:7,borderWidth:1,borderColor:"#D0BFFF"},
  orb:{position:"absolute",width:16,height:16,borderRadius:9,backgroundColor:"#70FFE9",boxShadow:"0 0 15px #55FFE9"},
  overlay:{...StyleSheet.absoluteFillObject,alignItems:"center",justifyContent:"center",padding:25,backgroundColor:"rgba(2,5,15,0.55)"},
  modal:{width:"100%",padding:26,borderRadius:26,alignItems:"center",backgroundColor:"rgba(20,29,52,0.82)",gap:12},
  modalTitle:{fontSize:34,color:"#fff",fontWeight:"900"},
  backText:{color:"#AFC2E8",fontSize:11,fontWeight:"800",letterSpacing:2,padding:10},
  tapHint:{position:"absolute",bottom:28,left:0,right:0}
});
