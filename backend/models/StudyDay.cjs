const mongoose=require('mongoose');
const schema=new mongoose.Schema({
 studentId:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
 day:{type:String,required:true},
 seconds:{type:Number,default:0,min:0,max:86400},
 lastPulseAt:{type:Date,required:true}
});
schema.index({studentId:1,day:1},{unique:true});
schema.index({day:1});
module.exports=mongoose.model('StudyDay',schema);
