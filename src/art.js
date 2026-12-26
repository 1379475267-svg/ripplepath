// RipplePath • a handmade, deterministic 16 px / cell island tileset.
// The soft boundaries are paint only. Movement always uses the original grid.
(() => {
  'use strict';
  const T = 16, H = T / 2;
  function hash(x, y, seed = 0) {
    let a = Math.imul(x, 0x1f123bb5) ^ Math.imul(y, 0x5f356495) ^ Math.imul(seed, 0x9e3779b9);
    a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
    a = Math.imul(a ^ (a >>> 15), 0x846ca68b);
    return (a ^ (a >>> 16)) >>> 0;
  }
  const random = (x, y, s) => hash(x, y, s) / 4294967296;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const little = new Uint8Array(Uint32Array.of(1).buffer)[0];
  const color = hex => {
    const n = parseInt(hex, 16);
    return little ? (0xff000000 | (n >> 16) | (n & 65280) | ((n & 255) << 16)) >>> 0
      : (n << 8 | 255) >>> 0;
  };
  const colors = s => s.split(' ').map(color);
  const sea = colors('338fc1 399fc9 3cadd1 4ec0d5 63d0d7 7adcda 9de8da cef6e5 f7fff0');
  const pasture = colors('8ec570 9dce70 add877 bce17e c9e884 d7ed92 e4f49b');
  const pines = colors('3a8561 428f5d 4e9d63 61ae69 70b96c 84c569 92cc6c');
  const ridges = colors('495f6d 546b75 5c777c 6e8588 7c9390 8ea39a a5b09b');
  const beach = colors('ce9451 dea359 ebba69 f4cd77 f9dc8c ffe6a0 fff0bd fff8d0');
  const forestInks = [
    colors('225744 24654a 277450 308c56 45a45a 66be5c 9bd966 805939'),
    colors('205749 1b634e 217658 268963 37a364 4fba68 81ce68 865534'),
    colors('285942 2d7044 37854c 449952 5eae51 80cc59 b7e366 956b42'),
  ];
  const stoneInks = [
    colors('384f65 465e77 5b778a 70889a 8da2ae aebdbd d4d9cb faefd5'),
    colors('3d5060 496073 586f7c 738990 8a9da0 aebaba c8cebe edeaca'),
    colors('354e60 415a70 506980 627e93 7f99a9 a2baca c4d6d8 e9f3de'),
  ];
  const wood = colors('57463e 774a38 925636 ac6439 ca8047 df9d51 f0b968 fdd683');
  const flower = colors('ef7f54 fffae6 ffd258 f69077 fffde3');
  const [grassShade,leafShade,pineShade,waveShade] = colors('689f54 8abc5a 275e49 307eaa');

  // Pixel sketches are anchored to their bottom centre. 0 = deepest outline.
  const spruce = [
    '......0......',
    '.....061.....',
    '.....651.....',
    '....66531....',
    '....65432....',
    '...6554321...',
    '..064543321..',
    '...1433221...',
    '..055544321..',
    '..654443221..',
    '.65432232110.',
    '..132223110..',
    '.55444332221.',
    '6554433332110',
    '0232321212100',
    '.01100001000.',
    '.....770.....',
  ];
  const fir = [
    '.....1.....',
    '....651....',
    '....652....',
    '...65421...',
    '..6544321..',
    '...43321...',
    '..6544321..',
    '.055433220.',
    '..2313220..',
    '.554432221.',
    '55443322221',
    '14223211110',
    '.010010010.',
    '....770....',
  ];
  const sapling = [
    '...5...',
    '..652..',
    '..542..',
    '.65431.',
    '..431..',
    '.55432.',
    '5433221',
    '1221110',
    '...7...',
  ];
  const peak = [
    '.......55........',
    '......5752.......',
    '.....577542......',
    '.....6766532.....',
    '....57755342.....',
    '...4566532232....',
    '...5655433221....',
    '..456544342212...',
    '..555444332211...',
    '.45443243321421..',
    '.544332332113311.',
    '45443232112223110',
    '23343221122211110',
    '1222132101121000.',
    '.01000001000.....',
  ];
  const mesa = [
    '........6566.......',
    '......56565543.....',
    '.....5655553432....',
    '....56565433222....',
    '...5665433223322...',
    '...5654533222222...',
    '..555444333212121..',
    '.45434422321221221.',
    '.43333221112211121.',
    '2432222132121100110',
    '012112210211001000.',
    '..01010010000......',
  ];
  const spire = [
    '......7........',
    '.....775.......',
    '.....7762......',
    '....777643.....',
    '....767563.....',
    '...66665542....',
    '...65545433....',
    '..6554443321...',
    '..5544343211...',
    '.544433231221..',
    '.554333221121..',
    '.4433222211110.',
    '433421211121110',
    '342322111001100',
    '232112100111100',
    '01210001110000.',
    '.000...........',
  ];
  const crag = [
    '....5556.....',
    '...576654....',
    '..56654232...',
    '.456544232...',
    '.4654432232..',
    '.5554321232..',
    '445543321232.',
    '5434433221110',
    '3323322121110',
    '223321011200.',
    '.01100000....',
  ];
  const rock = [
    '..5664...',
    '.565432..',
    '65543221.',
    '453322110',
    '23221110.',
    '.010000..',
  ];
  const stone = ['.654.', '54321', '23210', '.010.'];
  const tiny = ['65.', '321'];
  const shimmer = color('dcfbef');

  // Band-limited noise, stable in world coordinates. Layers never depend on
  // editing order, so a brush stroke will not randomize the rest of the map.
  function field(W, h, pitch, seed) {
    const data = new Float32Array(W * h);
    for (let y = 0; y < h; y++) {
      const j = (y / pitch) | 0, v = y / pitch - j;
      let a = 0, b = 0;
      for (let x = 0; x < W; x++) {
        const i = (x / pitch) | 0, u = x / pitch - i;
        if (!u) {
          a = x ? b : random(i,j,seed)*(1-v) + random(i,j+1,seed)*v;
          b = random(i+1,j,seed)*(1-v) + random(i+1,j+1,seed)*v;
        }
        data[y*W+x] = (a + (b-a)*u)*2 - 1;
      }
    }
    return data;
  }

  // Interpolate occupancy independently of the material. A joint coast
  // therefore remains smooth across grass/sand/rock tile transitions.
  function surfaces(grid, w, h, fine, soft) {
    const W = w*T, height = h*T, id = new Uint8Array(W*height);
    const tiles = new Uint8Array((w+2)*(h+2)), stride = w+2;
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
      const cell = grid[clamp(y,0,h-1)*w+clamp(x,0,w-1)];
      tiles[(y+1)*stride+x+1] = cell === 6 ? 0 : cell;
    }
    for (let y=0, k=0; y<height; y++) for (let x=0; x<W; x++,k++) {
      const px = x+H+.5+fine[k]*1.35+soft[k]*1.35;
      const py = y+H+.5+fine[k]*1.1-soft[k]*1.45;
      const i = px >> 4, j = py >> 4;
      const u = px/T - i, v = py/T - j, p = i+j*stride;
      const a = tiles[p], b = tiles[p+1], c = tiles[p+stride], d = tiles[p+stride+1];
      if (a===b && a===c && a===d) { id[k]=a; continue; }
      const f = (1-u)*(1-v), g = u*(1-v), m = (1-u)*v, n = u*v;
      if ((a?f:0)+(b?g:0)+(c?m:0)+(d?n:0) < .48) continue;
      // Select the dominant land material; merge repeated corners.
      let best = -1, mat = 1;
      if (a) { best = f+(b===a?g:0)+(c===a?m:0)+(d===a?n:0); mat=a; }
      if (b && b!==a) {
        const score = g+(c===b?m:0)+(d===b?n:0);
        if (score>best) {best=score;mat=b;}
      }
      if (c && c!==a && c!==b) {
        const score = m+(d===c?n:0);
        if (score>best) {best=score;mat=c;}
      }
      if (d && n>best) mat=d;
      id[k]=mat;
    }
    return id;
  }

  // Chamfer distance to either shoreline in thirds of a pixel.
  function shore(id, W, h) {
    const dst = new Uint8Array(id.length).fill(160);
    for (let dir=1;dir>=-1;dir-=2) {
      const row = W*dir;
      for (let y=dir>0?0:h-1;y>=0 && y<h;y+=dir) {
        const above = y-dir>=0 && y-dir<h;
        for (let x=dir>0?0:W-1;x>=0 && x<W;x+=dir) {
          const k = y*W+x, left = x-dir>=0 && x-dir<W, right = x+dir>=0 && x+dir<W;
          const m = !!id[k];
          let a = dst[k];
          if (left) a = Math.min(a,(!!id[k-dir]===m ? dst[k-dir] : 0)+3);
          if (above) {
            a = Math.min(a,(!!id[k-row]===m ? dst[k-row] : 0)+3);
            if (left) a = Math.min(a,(!!id[k-row-dir]===m ? dst[k-row-dir] : 0)+4);
            if (right) a = Math.min(a,(!!id[k-row+dir]===m ? dst[k-row+dir] : 0)+4);
          }
          dst[k]=a;
        }
      }
    }
    return dst;
  }

  function paint(ctx, grid, w, h) {
    const W=w*T, height=h*T;
    const frame=ctx.createImageData(W,height), pix=new Uint32Array(frame.data.buffer);
    const fine=field(W,height,4,41), soft=field(W,height,11,21), broad=field(W,height,35,46);
    const id=surfaces(grid,w,h,fine,soft), d=shore(id,W,height);
    const at=(x,y)=>x>=0 && y>=0 && x<w && y<h ? grid[y*w+x] : -1;
    function dot(x,y,c) {
      if (x>=0 && y>=0 && x<W && y<height) pix[y*W+x]=c;
    }
    function stamp(x,y,sprite,ink) {
      x -= sprite[0].length >> 1;
      y -= sprite.length-1;
      for (let j=0; j<sprite.length; j++) {
        const line=sprite[j];
        for (let i=0; i<line.length; i++) {
          const v=line.charCodeAt(i)-48;
          if (v>=0) dot(x+i,y+j,ink[v]);
        }
      }
    }

    for (let y=0,k=0;y<height;y++) for (let x=0;x<W;x++,k++) {
      const m=id[k], r=d[k], noise=soft[k]*1.25+fine[k]*.66+broad[k]*1.2;
      if (!m) {
        const z=r + soft[k]*4 + fine[k]*2 + broad[k]*5;
        const bluff = y>=3 && id[k-3*W];
        if (bluff && r<=9) {
          const q = (x>>1)%7;
          pix[k] = bluff===9 ? stoneInks[0][r<=3?2:1] :
            beach[r<=3 ? (q===2 || q===6?1:2) : (q===4 || q===0 ? 0:1)];
        } else if (r<=4) pix[k]=sea[8];
        else if (r<=7) pix[k]=sea[7];
        else if (z<12) pix[k]=sea[6];
        else if (z<21) pix[k]=sea[5];
        else if (z<32) pix[k]=sea[4];
        else if (z<49) pix[k]=sea[3];
        else if (z<73) pix[k]=sea[2];
        else pix[k]=sea[noise > .88?2:noise < -.86?0:1];
        if (r>8 && r<18 && z>12 && z<15.7 && fine[k]>.11) pix[k]=sea[7];
      } else {
        const s=clamp(Math.floor(3.2+noise),0,6);
        if (r<5) pix[k]=beach[6];
        else if (r<8+soft[k]*2+fine[k]) pix[k]=beach[4];
        else if (m===5) pix[k]=beach[clamp(Math.floor(4.45+noise),2,6)];
        else if (m===9) pix[k]=ridges[s];
        else if (m===3) pix[k]=pines[s];
        else pix[k]=pasture[s];
      }
    }

    // Little ripples, occasional whitecaps and shafts of reflected sun.
    for (let y=0;y<height;y+=4) for (let x=0;x<W;x+=7) {
      const b=hash(x,y,17), i=x+b%7, j=y+(b>>5&3), k=j*W+i;
      if (i>=W||j>=height||id[k]||d[k]<10||b%100>32) continue;
      const glint=d[k]>16&&b%31===0;
      const col=glint?shimmer:d[k]>36?(b%5?sea[4]:waveShade):sea[6];
      const l=1+(b>>>9)%5;
      for (let t=-1;t<l;t++) if (!id[k+t]&&d[k+t]>9) dot(i+t,j,col);
      if (glint) {
        dot(i+1,j-1,shimmer);dot(i+1,j-2,sea[6]);dot(i+1,j+1,shimmer);
      } else if (l>=4 && b%4===2) {
        dot(i+1,j-1,col);dot(i+2,j-1,col);dot(i+3,j-1,col);
      }
    }

    const sprites=[];
    function queue(x,y,mask,palette) {
      sprites.push({x,y,mask,palette});
    }
    // Meadow tufts, flowers, pebbles, clusters of conifers and outcrops.
    for (let j=0;j<h;j++) for (let i=0;i<w;i++) {
      const m=at(i,j), x=i*T+H, y=j*T+H, a=hash(i,j,193);
      if (m===1||m===5) {
        for(let t=0;t<5;t++){
          const b=hash(i,j,217+t), px=x+(b&15)-8, py=y+((b>>4)&15)-8, k=py*W+px;
          if (id[k]!==m||d[k]<10)continue;
          if (m===5) {
            dot(px,py,beach[3]);dot(px+1,py,beach[3]);
            if (b%3===0) dot(px+2,py+1,beach[6]);
          } else if (t<2 || b%3===1) {
            const base=soft[k]<.15 ? leafShade : pasture[1];
            dot(px,py,base); dot(px+1,py,base);
            if (b%5) {
              dot(px-1,py-1,base); dot(px+1,py-1,pasture[6]);
              dot(px+2,py-1,base); dot(px,py-1,pasture[5]);
              if (b%2===0) dot(px,py-2,base);
            }
          }
        }
        if (a%17===2 && m===1) {
          const c=flower[(a>>>8)%5];
          for (let t=0;t<3;t++) {
            const b=hash(i,j,157+t), px=x-5+b%11, py=y-5+(b>>>7)%10;
            if (id[py*W+px]!==1) continue;
            dot(px,py+2,grassShade);dot(px+1,py+1,grassShade);
            dot(px,py+1,flower[2]);dot(px,py,c);dot(px+1,py,c);
          }
        } else if (a%29===1) {
          stamp(x,y+1,stone,stoneInks[1]);stamp(x+4,y+2,tiny,stoneInks[1]);
        }
      } else if (m===3) {
        const f=(a&1)?1:-1;
        if (a%4!==0) queue(x-5*f,y+1-((a>>>6)%3),a%3?fir:sapling,forestInks[(a>>>9)%3]);
        queue(x+f*(1+((a>>>4)%4)),y+5+(a>>>7)%4,a%5?spruce:fir,forestInks[(a>>>2)%3]);
        if (a%3===1) queue(x-5*f,y+7,sapling,forestInks[(a>>>12)%3]);
      } else if (m===9) {
        const f=(a&1)?1:-1, packed=at(i,j-1)===9;
        const dx=f*((a>>>3)%4);
        const dy=packed ? ((a>>>8)%8)-3 : ((a>>>9)%3)-1;
        const hill=[crag,mesa,peak,crag,peak,spire][(a>>>13)%6];
        queue(x-4*f,y+1+dy,a%2?crag:rock,stoneInks[(a>>>7)%3]);
        queue(x+dx,y+5+dy,hill,stoneInks[a%3]);
        queue(x-5*f,y+6+(a>>>15)%3,a%3?rock:stone,stoneInks[1]);
      }
    }
    sprites.sort((a,b)=>a.y-b.y || a.x-b.x);
    for (const {x,y,mask} of sprites) {
      const r=(mask[0].length>>1)+1;
      for(let j=-2;j<=2;j++) for(let i=-r;i<=r;i++){
        if (i*i*5 + j*j*r*r > r*r*5)continue;
        const px=x+i+2,py=y+j-1,m=id[py*W+px];
        if (m) dot(px,py,m===9?stoneInks[0][1]:m===3?pineShade:m===5?beach[1]:grassShade);
      }
    }
    for (const {x,y,mask,palette} of sprites) stamp(x,y,mask,palette);

    // Draw a continuous plank deck; infer direction from neighbouring spans,
    // preferring the nearest pair of opposite dry banks for a single tile.
    function span(i,j) {
      const l=at(i-1,j), r=at(i+1,j), t=at(i,j-1), b=at(i,j+1);
      const dry=z=>z!==0 && z!==9 && z>0;
      let left=l===6, right=r===6, top=t===6, bottom=b===6;
      if (!left&&!right&&!top&&!bottom) {
        if (dry(t)+dry(b)>dry(l)+dry(r)) top=bottom=true;
        else left=right=true;
      } else if ((left||right) && !(top||bottom)) {
        if (!left && !dry(l) && (dry(t)||dry(b))) {top=dry(t);bottom=!top;}
        else if (!right && !dry(r) && (dry(t)||dry(b))) {top=dry(t);bottom=!top;}
        else left=right=true;
      } else if ((top||bottom) && !(left||right)) {
        if ((!top&&!dry(t)||!bottom&&!dry(b)) && (dry(l)||dry(r))) {left=dry(l);right=!left;}
        else top=bottom=true;
      }
      const horizontal=left||right, x=i*T+H, y=j*T+H;
      for (let v=-H;v<H;v++)for(let u=-H;u<H;u++) {
        const a=horizontal && (u>=-5||left) && (u<=4||right) && v>=-5&&v<=4;
        const c=(top||bottom) && (v>=-5||top) && (v<=4||bottom) && u>=-5&&u<=4;
        if(!a&&!c)continue;
        const q=a?u:v, z=a?v:u, h=hash(x+(a?(u>>2):0),y+(a?0:(v>>2)),24);
        let col=wood[(q&3)===0?2:(q&3)===1?7:h%2?5:6];
        if (a && c) {
          if ((u===-5&&!left)||(u===4&&!right)||(v===-5&&!top)||(v===4&&!bottom)) col=wood[1];
        } else if (z===-5||z===4) col=wood[z===-5?1:0];
        else if(z===-4||z===3)col=wood[z===-4?6:3];
        dot(x+u,y+v,col);
      }
      function peg(dx,dy){
        for(let b=-3;b<=1;b++)for(let a=-1;a<=1;a++)
          dot(x+dx+a,y+dy+b,b===-3?wood[7]:a===1?wood[1]:b===-2?wood[5]:wood[2]);
      }
      if (horizontal) {peg(-5,-5);peg(-5,4);if(r!==6){peg(5,-5);peg(5,4);}}
      else {peg(-5,-5);peg(4,-5);if(b!==6){peg(-5,5);peg(4,5);}}
    }
    for (let j=0;j<h;j++)for(let i=0;i<w;i++)if(at(i,j)===6)span(i,j);
    ctx.putImageData(frame,0,0);
  }

  let scratch;
  function draw(ctx, grid, w, h, size) {
    if (!scratch) scratch=document.createElement('canvas');
    if (scratch.width!==w*T || scratch.height!==h*T) {
      scratch.width=w*T; scratch.height=h*T;
    }
    paint(scratch.getContext('2d'),grid,w,h);
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(scratch,0,0,w*size,h*size);
    ctx.restore();
  }
  window.TerrainArt = { draw };
})();
