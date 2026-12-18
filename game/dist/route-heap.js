// Both routing graphs expand the lowest estimated total cost (f) first.
export class Heap {
  values=[];
  push(value){
    const a=this.values;
    let i=a.length;
    a.push(value);
    while(i){
      const parent=(i-1)>>1;
      if(a[parent].f<=value.f)break;
      a[i]=a[parent];
      i=parent;
    }
    a[i]=value;
  }
  pop(){
    const a=this.values,result=a[0],last=a.pop();
    if(a.length){
      let i=0;
      while(i*2+1<a.length){
        let child=i*2+1;
        if(child+1<a.length && a[child+1].f<a[child].f)child++;
        if(a[child].f>=last.f)break;
        a[i]=a[child];
        i=child;
      }
      a[i]=last;
    }
    return result;
  }
}
