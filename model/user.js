const mongoose = require('mongoose');

const user = mongoose.model('user', {
    username: {
        type: String,
        required: true,
    },
    password: {
        type: String,
        required: true
    }
});

module.exports = user;