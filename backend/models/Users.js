const mongoose = require('mongoose')
const bycrypt = require('bcryptjs')

const UserSchema = new mongoose.Schema({
    name:{
        type: String,
        required: true
    },
    mobileNo:{
        type: String,
        required: true,
        match: [/^\+?[1-9]\d{1,14}$/, "Please enter a valid mobile number."]
    },
    username: {
        type: String,
        required: true,
        unique: true,
    },
    password:{
        type: String,
        required: true
    },
    role:{
        type: String,
        enum: ['Admin', 'Student', 'Guest'],
        default: 'Guest',
        required: true,
    },
    createdAt:{
        type: Date,
        default: Date.now
    }
})

UserSchema.pre('save', async function (){
    if(!this.isModified('password')){
        return;
    }
    const salt = await bycrypt.genSalt(10);
    this.password = await bycrypt.hash(this.password, salt);
});

const User = mongoose.model('Users', UserSchema);

module.exports = User;