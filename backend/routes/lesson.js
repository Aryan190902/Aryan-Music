const LessonData = require('../models/Lesson');
const { Router } = require('express');
const roleMiddleware = require('../middleware/role');
const authMiddleware = require('../middleware/auth');
const router = Router();
router.get('/lessons', authMiddleware, roleMiddleware(['Admin', 'Student']), async(req, res) => {
    try{
        const lessons = await LessonData.find({isVisible: true});
        return res.status(200).json({
            lessons
        });
    }catch(err){
        return res.status(500).json({msg: 'Server error'});
    }
});

router.get('/lesson/:public_id', authMiddleware, roleMiddleware(['Admin', 'Student']), async(req, res) => {
    try{
        const lesson = await LessonData.findOne({
            public_id: req.params.public_id,
            isVisible: true
        });
        if(!lesson){
            return res.status(404).json({
                msg: 'Not found 404'
            });
        }
        return res.status(200).json({
            lesson
        });
    }catch(err){
        return res.status(500).json({msg: 'Server error'});
    }
})
module.exports = router;
