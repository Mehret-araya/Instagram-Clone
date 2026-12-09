import mongoose from "mongoose";


const notificationSchema = new mongoose.Schema(

{

    receiver:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
        required:true
    },


    sender:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
        required:true
    },


    type:{
        type:String,
        enum:[
            "like",
            "comment",
            "follow",
            "follow_request",
            "story_view",
            "message"
        ],
        required:true
    },


    post:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"Post",
        default:null
    },
    story: { type: mongoose.Schema.Types.ObjectId, ref: "Story", default: null },


    message:{
        type:String,
        required:true
    },


    isRead:{
        type:Boolean,
        default:false
    }


},

{
    timestamps:true
}

);



notificationSchema.index({ receiver: 1, createdAt: -1 });

const Notification = mongoose.model(
    "Notification",
    notificationSchema
);


export default Notification;
