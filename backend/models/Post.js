import mongoose from "mongoose";


const postSchema = new mongoose.Schema(
{
    user:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
        required:true
    },


    image:{
        url:{
            type:String,
            required:true
        },

        public_id:{
            type:String,
            required:true
        }
    },
    images: [{
        url: { type: String, required: true },
        public_id: { type: String, required: true },
    }],


    caption:{
        type:String,
        maxlength:2200
    },
    hashtags:[
    {
        type:String
    }
],


    likes:[
        {
            type:mongoose.Schema.Types.ObjectId,
            ref:"User"
        }
    ],


    comments:[
    {
        user:{
            type:mongoose.Schema.Types.ObjectId,
            ref:"User"
        },

        text:{
            type:String,
            required:true,
            maxlength:500
        },

        replies:[
            {
                user:{
                    type:mongoose.Schema.Types.ObjectId,
                    ref:"User"
                },

                text:{
                    type:String,
                    required:true,
                    maxlength:500
                },

                createdAt:{
                    type:Date,
                    default:Date.now
                }
            }
        ]
    }
]



},
{
    timestamps:true
});

postSchema.index({ user: 1, createdAt: -1, _id: -1 });
postSchema.index({ hashtags: 1, createdAt: -1 });


const Post = mongoose.model(
    "Post",
    postSchema
);


export default Post;
