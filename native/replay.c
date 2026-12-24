// SPDX-License-Identifier: MIT
// Replay identical public input packets against the native Blood library.
// The web build supplies a report after each frame. Match decisions exactly
// and compare continuous meters with a small tolerance for platform math.
#include "experience.h"
#include <stdlib.h>
#include <stdio.h>
#include <math.h>

static size_t frame;
static const char *script;

static void require(int good,const char *what) {
    if (good) return;
    fprintf(stderr,"%s at frame %zu: %s\n",script,frame,what);
    exit(1);
}

static void trap(void) {
    if (blood_cdylib_last_trap()) require(0,blood_last_trap_msg());
}

static void read_words(FILE *in,float *array,size_t length){
    require(fread(array,sizeof(float),length,in)==length,"invalid recording");
}

static void replay(const char *name) {
    uint32_t cfg[CFG_WORDS]={0}, out[OUT_WORDS]={0};
    float start[VE_START],controls[VE_CONTROL],input[IN_WORDS];
    float report[VE_REPORT]={0},reference[VE_REPORT],env[ENV_WORDS]={0};
    script=name;
    frame=0;
    FILE *in=fopen(script,"rb");
    require(in!=NULL,"cannot open recording");
    uint64_t h=bxr_boot(cfg,CFG_WORDS);
    trap();
    require(cfg[CFG_VERSION]==VERSION&&cfg[CFG_TARGET_HZ]==90,"unexpected Blood XR ABI");
    const size_t instances=(size_t)cfg[CFG_MAX_INSTANCES]*INSTANCE_STRIDE;
    const size_t batches=(size_t)cfg[CFG_MAX_DRAWS]*DRAW_STRIDE;
    const size_t events=(size_t)cfg[CFG_MAX_EVENTS]*EVENT_STRIDE;
    float *model=calloc(instances,sizeof(float));
    uint32_t *draw=calloc(batches,sizeof(uint32_t));
    uint32_t *sounds=calloc(events,sizeof(uint32_t));
    require(model&&draw&&sounds,"allocation");
    read_words(in,start,VE_START);
    ve_start(h,start,VE_START);
    trap();
    while(fread(controls,sizeof(float),1,in)==1){
        read_words(in,controls+1,VE_CONTROL-1);
        read_words(in,input,IN_WORDS);
        read_words(in,reference,VE_REPORT);
        ve_control(h,controls,VE_CONTROL);
        trap();
        bxr_frame(h,input,IN_WORDS,out,OUT_WORDS,model,instances,draw,batches,sounds,events,env,ENV_WORDS);
        trap();
        ve_report(h,report,VE_REPORT);
        trap();
        require(out[OUT_INSTANCES]>0&&out[OUT_INSTANCES]<=cfg[CFG_MAX_INSTANCES],"bad instance count");
        require(out[OUT_DRAWS]>0&&out[OUT_DRAWS]<=cfg[CFG_MAX_DRAWS],"bad draw count");
        for(size_t i=0;i<out[OUT_DRAWS];i++){
            const uint32_t *row=draw+i*DRAW_STRIDE;
            require(row[DRAW_MESH]<out[OUT_MESH_COUNT]&&row[DRAW_MATERIAL]<out[OUT_MATERIAL_COUNT],"bad draw binding");
            require(row[DRAW_FIRST]+row[DRAW_COUNT]<=out[OUT_INSTANCES],"bad draw range");
        }
        const size_t fields[]={0,1,2,6,7,8,10,11,16,17,18,19,20,21,22,23,26,27,28,29,30,31,32,37,42,43,48,49,50,51,52,53,56,57,79,236,237,238,239};
        for(size_t k=0;k<sizeof fields/sizeof fields[0];k++){
            size_t i=fields[k];
            if(!isfinite(report[i])||fabsf(report[i]-reference[i])>.001f){
                fprintf(stderr,"word %zu, WebAssembly %.6f, native %.6f\n",i,reference[i],report[i]);
                require(0,"simulation mismatch");
            }
        }
        frame++;
    }
    require(feof(in)&&frame>60,"empty replay");
    fclose(in);
    require(start[1]==2||report[10]==1,"case incomplete");
    float materials[MAX_MATERIALS*MATERIAL_STRIDE]={0};
    bxr_copy_materials(h,materials,MAX_MATERIALS*MATERIAL_STRIDE);
    trap();
    for(uint32_t i=0;i<out[OUT_MESH_COUNT];i++){
        uint32_t info[MESH_INFO_WORDS]={0};
        bxr_mesh_info(h,i,info,MESH_INFO_WORDS);
        trap();
        const size_t words=(size_t)info[0]*VERTEX_STRIDE, n=info[1];
        float *v=calloc(words+1,sizeof(float));
        uint32_t *ix=calloc(n+1,sizeof(uint32_t));
        require(v&&ix,"mesh allocation");
        bxr_copy_mesh(h,i,v,words,ix,n);
        trap();
        for(size_t j=0;j<n;j++)require(ix[j]<info[0],"mesh index out of range");
        for(size_t j=0;j<words;j++)require(isfinite(v[j]),"non-finite vertex");
        free(v);free(ix);
    }
    printf("Case %.0f, mode %.0f, %zu matching frames, %u meshes, score %.0f\n",start[0],start[1],frame,out[OUT_MESH_COUNT],report[27]);
    free(model);free(draw);free(sounds);
    bxr_free(h);
    trap();
}
int main(int argc,char **argv){
    if(argc<2)return 2;
    blood_thread_enter();
    for(int i=1;i<argc;i++)replay(argv[i]);
    blood_thread_leave();
    return 0;
}
