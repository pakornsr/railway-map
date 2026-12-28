const INFO={"11":["ชุมทางบ้านภาชี","เชียงใหม่"],"11/21 · ช่วงทางร่วมกรุงเทพฯ–ชุมทางบ้านภาชี":["กรุงเทพ (หัวลำโพง)","ชุมทางบ้านภาชี"],"12":["ชุมทางบ้านดารา","สวรรคโลก"],"21":["ชุมทางบ้านภาชี","อุบลราชธานี"],"23":["นครราชสีมา","เขากระโดง"],"24":["ชุมทางถนนจิระ","สะพานมิตรภาพหนองคาย"],"25":["ชุมทางแก่งคอย","ชุมทางบัวใหญ่"],"31":["กรุงเทพ (หัวลำโพง)","ชายแดนไทย–กัมพูชา"],"32":["มักกะสัน","แม่น้ำ"],"33":["ช่องนนทรี","คลังน้ำมันบางจาก"],"34":["ชุมทางฉะเชิงเทรา","ท่าเรือสัตหีบ"],"35":["ศรีราชา","แหลมฉบัง"],"36":["เขาชีจรรย์","มาบตาพุด"],"37":["คลองสิบเก้า","ชุมทางแก่งคอย"],"41":["ธนบุรี","สุไหงโก-ลก"],"41 · บางซื่อ–บางซ่อน–บางบำหรุ–ตลิ่งชัน":["ชุมทางบางซื่อ","ชุมทางตลิ่งชัน"],"42":["ชุมทางหนองปลาดุก","น้ำตก"],"43":["ชุมทางหนองปลาดุก","สุพรรณบุรี"],"44":["ชุมทางบ้านทุ่งโพธิ์","คีรีรัฐนิคม"],"45":["ชุมทางเขาชุมทอง","นครศรีธรรมราช"],"46":["ชุมทางทุ่งสง","กันตัง"],"47":["ชุมทางหาดใหญ่","ปาดังเบซาร์"],"51":["วงเวียนใหญ่","มหาชัย"],"52":["บ้านแหลม","แม่กลอง"]};
const $=s=>document.querySelector(s),title=r=>r.includes(" · ")||r.includes("/")?r:`สาย ${r}`,interp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];

// เพิ่ม CSS Filter เปลี่ยน OSM ปกติให้เป็นโหมด ขาว-ดำ สว่างตา (Swiss Editorial / Clean Light)
document.head.insertAdjacentHTML("beforeend", `<style>
    .osm-bw-light { filter: grayscale(100%) contrast(110%) brightness(105%); }
</style>`);

// สูตรคำนวณระยะทางจริงบนแผนที่
const distKm = (p1, p2) => {
    const R = 6371;
    const dLat = (p2[1]-p1[1]) * Math.PI / 180;
    const dLon = (p2[0]-p1[0]) * Math.PI / 180;
    const a = Math.sin(dLat/2)**2 + Math.cos(p1[1]*Math.PI/180) * Math.cos(p2[1]*Math.PI/180) * Math.sin(dLon/2)**2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
};

const station=r=>{
    let src = (r.to && r.meter>=500) ? r.to : r.from;
    if (!src) src = r.from || {};
    let s = src.station_range||"ไม่พบข้อมูลอ้างอิง";
    return s.split(/\s*\(?พิจารณา/)[0].replace(/[\s(（]+$/, '').trim();
};

const place=(r,key)=>{const values=[r.from?.[key],r.to?.[key]].flatMap(v=>(v||"").split(" / ")).filter(Boolean);return [...new Set(values)].join(" / ")||"ไม่พบข้อมูลอ้างอิง"};

let data,routes=[],selected="all",baseLayer,railLayer=L.layerGroup(),resultLayer=L.layerGroup(),active=null;
const map=L.map("map",{zoomControl:false,preferCanvas:true,minZoom:5,maxZoom:18,maxBounds:[[4.5,96.5],[21.5,107]],maxBoundsViscosity:1}).setView([13.1,101.1],6);L.control.zoom({position:"topright"}).addTo(map);railLayer.addTo(map);resultLayer.addTo(map);

function setBase(base){
    if(baseLayer)map.removeLayer(baseLayer);
    const normal=base==="map";
    baseLayer=L.tileLayer(
        normal?"https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png":"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
            subdomains:"abc",
            maxZoom:18,
            keepBuffer:6,
            updateWhenZooming:false,
            updateWhenIdle:true,
            crossOrigin:true,
            attribution:normal?"© OpenStreetMap contributors":"© Esri, Maxar",
            className: normal ? "osm-bw-light" : "" // เรียกใช้คลาสเปลี่ยนสีขาวดำ
        }
    ).addTo(map);
    baseLayer.bringToBack();
}
setBase("map");

function drawRails(){
    railLayer.clearLayers();
    const renderer=L.canvas({padding:.6});
    // โชว์เฉพาะรางรถไฟจริงๆ (data.rails) ด้วยสีแดง
    if (data && data.rails) {
        data.rails.forEach(line=>L.polyline(line.map(c=>[c[1],c[0]]),{
            renderer,
            color:"#e63323", // สีแดง
            weight: 2.5,     // ปรับความหนาให้เด่นชัดขึ้น
            opacity: 1, 
            interactive:false
        }).addTo(railLayer));
    }
}

function copy(item){navigator.clipboard.writeText(`${item.coord[1].toFixed(6)}, ${item.coord[0].toFixed(6)}`)}
function showPopup(item){active=item;const p=map.latLngToContainerPoint([item.coord[1],item.coord[0]]),box=$("#popup"),left=Math.max(12,Math.min(map.getSize().x-318,p.x+14)),top=Math.max(72,Math.min(map.getSize().y-300,p.y-110));box.innerHTML=`<div class="mapPopup" style="left:${left}px;top:${top}px"><button class="popupClose">×</button><span class="popupKicker">${title(item.route)}</span><strong>กม. ${item.label}</strong><small>${(INFO[item.route]||[]).join(" → ")}</small><div class="popupMeta"><div><span>ระหว่างสถานี</span><b>${station(item)}</b></div><div><span>อำเภอ</span><b>${place(item,"district")}</b></div><div><span>จังหวัด</span><b>${place(item,"province")}</b></div></div><div class="popupCoords"><span>LAT</span>${item.coord[1].toFixed(6)}<span>LONG</span>${item.coord[0].toFixed(6)}</div><div class="popupActions"><button class="copyPopup">คัดลอกพิกัด</button><a href="https://www.google.com/maps/search/?api=1&query=${item.coord[1]},${item.coord[0]}" target="_blank" rel="noreferrer">เปิด Google Maps ↗</a></div></div>`;box.querySelector(".popupClose").onclick=()=>box.innerHTML="";box.querySelector(".copyPopup").onclick=()=>copy(item)}
function renderResults(found){resultLayer.clearLayers();$("#results").innerHTML=`<div class="resultSummary"><b>พบ ${found.length} สายทาง</b><span>${found[0].label}</span></div>`;found.forEach(item=>{const icon=L.divIcon({className:"resultMarker",html:'<span class="resultMarkerDot"></span>',iconSize:[48,48],iconAnchor:[24,24]}),marker=L.marker([item.coord[1],item.coord[0]],{icon,title:`${title(item.route)} กม. ${item.label}`,keyboard:true,zIndexOffset:900}).on("click",()=>showPopup(item)).addTo(resultLayer),card=document.createElement("article");card.className="resultCard";card.innerHTML=`<div class="resultTop"><b>${title(item.route)}</b><span>${item.label}</span></div><div class="resultRoute">${(INFO[item.route]||[]).join(" → ")}</div><div class="resultMeta"><div><span>ระหว่างสถานี</span><b>${station(item)}</b></div><div><span>อำเภอ</span><b>${place(item,"district")}</b></div><div><span>จังหวัด</span><b>${place(item,"province")}</b></div></div><div class="coords">${item.coord[1].toFixed(6)}, ${item.coord[0].toFixed(6)}</div><div class="cardActions"><span>${item.to?`${item.from.km_text}–${item.to.km_text}`:item.from.km_text}</span><div><button>คัดลอก</button><a target="_blank" rel="noreferrer" href="https://www.google.com/maps/search/?api=1&query=${item.coord[1]},${item.coord[0]}">Google Maps</a></div></div>`;card.onclick=()=>{map.flyTo([item.coord[1],item.coord[0]],Math.max(map.getZoom(),11),{duration:.55});showPopup(item)};card.querySelector("button").onclick=e=>{e.stopPropagation();copy(item);e.target.textContent="คัดลอกแล้ว"};card.querySelector("a").onclick=e=>e.stopPropagation();$("#results").appendChild(card);marker.getElement()?.setAttribute("aria-label",`${title(item.route)} กม. ${item.label} แตะเพื่อดูรายละเอียด`)})}

// ฟังก์ชันไต่ไปตาม Shapefile รถไฟจริงๆ 
function getPointOnRail(ptA, ptB, targetVal, mode) {
    if (!data || !data.rails) return null;
    let bestLine = null, bestDist = Infinity, idxA = -1, idxB = -1;

    data.rails.forEach(line => {
        let dLocA = Infinity, dLocB = Infinity, iA = -1, iB = -1;
        line.forEach((pt, i) => {
            let da = distKm(pt, ptA);
            let db = distKm(pt, ptB);
            if(da < dLocA) { dLocA = da; iA = i; }
            if(db < dLocB) { dLocB = db; iB = i; }
        });
        if(dLocA + dLocB < bestDist && dLocA < 2 && dLocB < 2) { 
            bestDist = dLocA + dLocB;
            bestLine = line;
            idxA = iA;
            idxB = iB;
        }
    });

    if (!bestLine || idxA === idxB) return null;

    let step = idxB > idxA ? 1 : -1;
    
    if (mode === "interp") {
        let path = [];
        for(let i = idxA; i !== idxB + step; i += step) path.push(bestLine[i]);
        path[0] = ptA; path[path.length-1] = ptB;
        
        let totalD = 0, dists = [0];
        for(let i=0; i<path.length-1; i++){
            totalD += distKm(path[i], path[i+1]);
            dists.push(totalD);
        }
        if(totalD === 0) return ptA;
        
        let targetD = totalD * targetVal; 
        for(let i=0; i<path.length-1; i++){
            if(targetD <= dists[i+1]) {
                let segLen = dists[i+1] - dists[i];
                return interp(path[i], path[i+1], segLen===0?0:(targetD - dists[i])/segLen);
            }
        }
        return ptB;
    } else {
        let currentDist = 0;
        let isFwd = mode === "extrap_forward";
        let startIdx = isFwd ? idxB : idxA;
        let startPt = isFwd ? ptB : ptA;
        let moveStep = isFwd ? step : -step;
        
        for (let i = startIdx; (moveStep > 0 ? i < bestLine.length - 1 : i > 0); i += moveStep) {
            let p1 = i === startIdx ? startPt : bestLine[i];
            let p2 = bestLine[i+moveStep];
            let d = distKm(p1, p2);
            if (currentDist + d >= targetVal) { 
                let ratio = (targetVal - currentDist) / d;
                return interp(p1, p2, ratio);
            }
            currentDist += d;
        }
        return bestLine[moveStep > 0 ? bestLine.length-1 : 0];
    }
}

function search(){
    const message = $("#message");
    if(!data || !data.points) {
        message.className="error";
        message.textContent="ข้อมูลแผนที่กำลังโหลด กรุณารอสักครู่...";
        return;
    }

    const kmRaw = $("#km").value.trim();
    const meterRaw = $("#meter").value.trim();
    
    if(kmRaw === ""){
        message.className="error";
        message.textContent="กรุณากรอก กม.";
        return;
    }
    
    const k = Number(kmRaw);
    const m = meterRaw === "" ? 0 : Number(meterRaw);
    
    if(!Number.isInteger(k)||k<0||!Number.isInteger(m)||m<0||m>999){
        message.className="error";
        message.textContent="กรุณากรอก กม. เป็นจำนวนเต็ม และเมตร 0–999";
        return;
    }
    
    const found=[];
    const targetKm = k + (m / 1000);

    (selected==="all"?routes:[selected]).forEach(code=>{
        const pts = data.points.filter(p=>p.route===code).sort((x,y)=>x.km-y.km);
        if(pts.length === 0) return;

        const minKm = pts[0].km;
        const maxKm = pts[pts.length-1].km;
        
        const closestKmDiff = Math.min(...pts.map(p => Math.abs(p.km - targetKm)));
        if (closestKmDiff > 5) return; 

        const exact = pts.find(p=>p.km===k);
        if(exact && m === 0) {
            found.push({route:code,label:`${k}+000`,coord:exact.coord,from:exact,to:null,meter:m});
            return;
        }

        const prevs = pts.filter(p=>p.km <= targetKm);
        const nexts = pts.filter(p=>p.km > targetKm);

        let a = prevs.length ? prevs[prevs.length-1] : null;
        let b = nexts.length ? nexts[0] : null;
        let rawCoord = null;

        if (a && b) {
            let ratio = (targetKm - a.km) / (b.km - a.km);
            rawCoord = interp(a.coord, b.coord, ratio);
        } else if (a && !b && pts.length >= 2) {
            let p1 = pts[pts.length-2];
            let p2 = pts[pts.length-1];
            let ratio = (targetKm - p1.km) / (p2.km - p1.km);
            rawCoord = interp(p1.coord, p2.coord, ratio);
            b = a; 
        } else if (!a && b && pts.length >= 2) {
            let p1 = pts[0];
            let p2 = pts[1];
            let ratio = (targetKm - p1.km) / (p2.km - p1.km);
            rawCoord = interp(p1.coord, p2.coord, ratio);
            a = b; 
        }

        if (rawCoord) {
            let snappedCoord = rawCoord;
            let minDist = Infinity;
            
            data.rails.forEach(line => {
                for(let i=0; i<line.length-1; i++) {
                    let p1 = line[i], p2 = line[i+1];
                    let dx = p2[0] - p1[0], dy = p2[1] - p1[1];
                    let l2 = dx*dx + dy*dy;
                    let t = 0;
                    if(l2 > 0) {
                        t = ((rawCoord[0] - p1[0]) * dx + (rawCoord[1] - p1[1]) * dy) / l2;
                        t = Math.max(0, Math.min(1, t)); 
                    }
                    let projX = p1[0] + t * dx;
                    let projY = p1[1] + t * dy;
                    let distSq = (rawCoord[0] - projX)**2 + (rawCoord[1] - projY)**2;
                    
                    if(distSq < minDist) {
                        minDist = distSq;
                        snappedCoord = [projX, projY];
                    }
                }
            });
            
            let finalCoord = minDist < 0.0025 ? snappedCoord : rawCoord;

            found.push({
                route:code,
                label:`${k}+${String(m).padStart(3,"0")}`,
                coord:finalCoord,
                from:a,
                to:b,
                meter:m
            });
        }
    });
    
    if(!found.length){
        message.className="error";
        message.textContent="ไม่พบข้อมูล (เลขกิโลเมตรอาจไกลเกินกว่าทางรถไฟจริงของสายที่เลือก)";
        $("#results").innerHTML="";
        resultLayer.clearLayers();
        return;
    }
    message.className="hint";
    message.textContent="แตะหมุดหรือรายการผลลัพธ์เพื่อดูรายละเอียด";
    renderResults(found);
    map.flyTo([found[0].coord[1],found[0].coord[0]],Math.max(map.getZoom(),11),{duration:.55});
}

fetch("map-data.json").then(r=>r.json()).then(d=>{data=d;routes=[...new Set(d.points.map(p=>p.route))].sort((a,b)=>a.localeCompare(b,"th",{numeric:true}));$("#pointCount").textContent=d.points.length.toLocaleString("th-TH");$("#routeCount").textContent=routes.length;routes.forEach(r=>$("#route").insertAdjacentHTML("beforeend",`<option value="${r}">${title(r)} (${(INFO[r]||[]).join("–")})</option>`));drawRails();$("#loading").remove()}).catch(()=>{$("#loading").textContent="ไม่สามารถโหลดข้อมูลได้"});

$("#route").onchange=e=>{selected=e.target.value;$("#results").innerHTML="";resultLayer.clearLayers();$("#popup").innerHTML="";const info=INFO[selected],label=selected==="all"?"ทุกสายทาง":title(selected);$("#mapRoute").textContent=label;$("#mapRouteInfo").textContent=info?info.join(" → "):"";$("#routeInfo").innerHTML=info?`<div class="routeInfo"><span>ต้นทาง — ปลายทาง</span><b>${info[0]}</b><i>→</i><b>${info[1]}</b></div>`:"";drawRails()};

const searchBtn = $("#searchBtn");
if(searchBtn) {
    searchBtn.onclick = e => {
        e.preventDefault();
        search();
    };
}

const searchForm = $("#searchForm");
if(searchForm) {
    searchForm.onsubmit = e => {
        e.preventDefault();
        search();
        if (document.activeElement) document.activeElement.blur();
    };
}

["#km", "#meter"].forEach(id => {
    const el = $(id);
    if(el) {
        el.onkeydown = e => {
            if(e.key === "Enter") {
                e.preventDefault();
                search();
                if (document.activeElement) document.activeElement.blur();
            }
        };
    }
});

document.querySelectorAll(".basemap button").forEach(b=>b.onclick=()=>{document.querySelectorAll(".basemap button").forEach(x=>x.classList.remove("active"));b.classList.add("active");setBase(b.dataset.base)});
map.on("movestart click",()=>$("#popup").innerHTML="");
$("#donateBtn").onclick=()=>$("#donate").hidden=false;
$("#closeDonate").onclick=()=>$("#donate").hidden=true;
$("#donate").onclick=e=>e.target.id==="donate"&&($("#donate").hidden=true);

document.onkeydown = e => {
    if(e.key === "Escape") {
        $("#donate").hidden = true;
        $("#popup").innerHTML = "";
    }
};