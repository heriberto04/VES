/* Local WebGL 2 stage. Adapters provide geometry, materials and shot direction. */
(() => {
  const vertexSource = `#version 300 es
    layout(location=0) in vec3 vertex;
    layout(location=1) in vec3 normal;
    uniform vec3 origin, scale, eye, side, up, forward;
    uniform vec2 lens;
    out vec3 point, surface, local;
    out float distanceToCamera;
    void main(){
      local=vertex;
      point=origin+vertex*scale;
      surface=normalize(normal/scale);
      vec3 view=point-eye;
      float depth=dot(view,forward);
      distanceToCamera=depth;
      gl_Position=vec4(dot(view,side)*lens.x,dot(view,up)*lens.y,
        depth*1.002-.201,depth);
    }`;
  const fragmentSource = `#version 300 es
    precision highp float;
    uniform vec3 color, eye, haze;
    uniform int finish;
    in vec3 point, surface, local;
    in float distanceToCamera;
    out vec4 pixel;
    void main(){
      if(finish==3){
        float shadow=1.-smoothstep(.04,.5,length(local.xz));
        pixel=vec4(.18,.10,.07,shadow*.32);
        return;
      }
      vec3 n=normalize(surface);
      vec3 key=normalize(vec3(-.65,1.,.66));
      vec3 fill=normalize(vec3(.45,.6,-.8));
      vec3 view=normalize(eye-point);
      float light=.43+max(0.,dot(n,key))*.52+max(0.,dot(n,fill))*.22;
      vec3 albedo=color;
      if(finish==2){
        float grain=sin(point.z*22.+sin(point.x*.83+point.z)*1.7+sin(point.z*5.));
        albedo*=.96+grain*.047+sin(point.z*74.+point.x*.5)*.018;
      }
      float shine=pow(max(0.,dot(n,normalize(view+key))),40.);
      float rim=pow(max(0.,dot(n,normalize(view+fill))),23.);
      vec3 lit=albedo*light+vec3(.94,.97,1.)*(shine*.31+rim*.18)*float(finish==1);
      pixel=vec4(mix(lit,haze,smoothstep(17.,44.,distanceToCamera)*.84),1.);
    }`;

  const subtract = (a,b) => a.map((value,index)=>value-b[index]);
  const cross = (a,b) => [
    a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0],
  ];
  const normalize = v => v.map(value=>value/Math.hypot(...v));
  const rgb = color => color.match(/[\da-f]{2}/gi).map(value=>parseInt(value,16)/255);

  function roundedBox() {
    const result=[];
    // Extra vertices at the bevel keep most of each face flat.
    const stops=[-.5,-.48,-.46,-.42,.42,.46,.48,.5];
    for(let axis=0;axis<3;axis++) for(const sign of [-1,1]){
      const vertex=(u,v)=>{
        const p=[0,0,0];
        p[axis]=sign*.5;p[(axis+1)%3]=u;p[(axis+2)%3]=v;
        const inner=p.map(value=>Math.max(-.455,Math.min(.455,value)));
        const n=normalize(subtract(p,inner));
        return [...inner.map((value,i)=>value+n[i]*.045),...n];
      };
      for(let i=1;i<stops.length;i++) for(let j=1;j<stops.length;j++){
        const a=vertex(stops[i-1],stops[j-1]),b=vertex(stops[i],stops[j-1]);
        const c=vertex(stops[i],stops[j]),d=vertex(stops[i-1],stops[j]);
        result.push(...a,...b,...c,...a,...c,...d);
      }
    }
    return result;
  }

  function cylinder() {
    const result=[];
    const vertex=(a,y,r,normal)=>[Math.cos(a)*r,y,Math.sin(a)*r,...normal];
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16,b=(i+1)*Math.PI/16;
      const na=[Math.cos(a),0,Math.sin(a)],nb=[Math.cos(b),0,Math.sin(b)];
      const p=vertex(a,-.5,.5,na),q=vertex(b,-.5,.5,nb);
      const r=vertex(b,.5,.5,nb),s=vertex(a,.5,.5,na);
      result.push(...p,...q,...r,...p,...r,...s);
      for(const y of [-.5,.5]){
        const n=[0,Math.sign(y),0];
        result.push(0,y,0,...n,...vertex(a,y,.5,n),...vertex(b,y,.5,n));
      }
    }
    return result;
  }

  function create() {
    const canvas=document.createElement('canvas');
    const gl=canvas.getContext('webgl2',{antialias:true,alpha:false});
    if(!gl) throw new Error('WebGL 2 is required for this adapter.');
    const program=gl.createProgram();
    for(const [kind,source] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]){
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const uniforms=Object.fromEntries(['origin','scale','eye','side','up','forward','lens','color','haze','finish']
      .map(name=>[name,gl.getUniformLocation(program,name)]));
    const meshes=new Map();
    const colors=new Map();
    const color = value => {
      if(!colors.has(value)) colors.set(value,rgb(value));
      return colors.get(value);
    };
    const shadowPlane=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,-.5],[.5,.5],[-.5,.5]]
      .flatMap(([x,z])=>[x,0,z,0,1,0]);
    for(const [name,coords] of [['box',roundedBox()],['cylinder',cylinder()],['plane',shadowPlane]]){
      const vao=gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(coords),gl.STATIC_DRAW);
      for(const index of [0,1]){
        gl.enableVertexAttribArray(index);
        gl.vertexAttribPointer(index,3,gl.FLOAT,false,24,index*12);
      }
      meshes.set(name,{vao,count:coords.length/6});
    }
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    return {
      begin(width,height,eye,target,haze='#bfae99'){
        if(gl.isContextLost()) throw new Error('WebGL context lost during 3D rendering.');
        if(canvas.width!==width) canvas.width=width;
        if(canvas.height!==height) canvas.height=height;
        const forward=normalize(subtract(target,eye)),side=normalize(cross(forward,[0,1,0]));
        gl.viewport(0,0,width,height);
        gl.clearColor(...color(haze),1);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.uniform3fv(uniforms.haze,color(haze));
        gl.uniform3fv(uniforms.eye,eye);gl.uniform3fv(uniforms.forward,forward);
        gl.uniform3fv(uniforms.side,side);gl.uniform3fv(uniforms.up,cross(side,forward));
        gl.uniform2f(uniforms.lens,2.75*height/width,2.75);
      },
      draw(mesh,origin,scale,value,finish=0){
        const {vao,count}=meshes.get(mesh);
        gl.uniform3fv(uniforms.origin,origin);gl.uniform3fv(uniforms.scale,scale);
        gl.uniform3fv(uniforms.color,color(value));
        gl.uniform1i(uniforms.finish,finish);
        if(finish===3){
          gl.depthMask(false);gl.enable(gl.BLEND);
        }
        gl.bindVertexArray(vao);
        gl.drawArrays(gl.TRIANGLES,0,count);
        if(finish===3){
          gl.depthMask(true);gl.disable(gl.BLEND);
        }
      },
      composite(ctx,width,height){
        ctx.drawImage(canvas,0,0,width,height);
      },
    };
  }
  VES.webglStage={create};
})();
