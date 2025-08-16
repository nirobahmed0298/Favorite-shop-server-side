const express = require('express');
const app = express();
let jwt = require('jsonwebtoken');
const cors = require('cors');
require('dotenv').config()

const port = process.env.PORT || 5001;

// middleware
app.use(cors());
app.use(express.json());


const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.z7tru.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});

// JWT  require('crypto').randomBytes(64).toString('hex')

async function run() {
    try {
        // Connect the client to the server	(optional starting in v4.7)
        await client.connect();

        const userCollection = client.db("FavoriteCom").collection("users");
        const productsCollection = client.db("FavoriteCom").collection("products");


        // JWT Related APIs
        app.post('/jwt', async (req, res) => {
            const user = req.body;
            const token = jwt.sign(user, process.env.ACCESS_TOKEN_SECRET, { expiresIn: '1h' });
            res.send({ token });
        })
        // VerifyToken MiddleWares
        const verifyToken = (req, res, next) => {
            if (!req.headers.authorization) {
                return res.status(401).send({ message: 'unauthorized access' });
            }
            const token = req.headers.authorization.split(' ')[1];
            jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, (err, decoded) => {
                if (err) {
                    return res.status(401).send({ message: 'unauthorized access' })
                }
                req.decoded = decoded;
                next();
            })
        }

        // use verify admin after verifyToken
        const verifyAdmin = async (req, res, next) => {
            const email = req.decoded.email;
            const query = { email: email };
            const user = await userCollection.findOne(query);
            const isAdmin = user?.role === 'admin';
            if (!isAdmin) {
                return res.status(403).send({ message: 'forbidden access' });
            }
            next();
        }


        //products

        app.post('/products', async (req, res) => {
            const newProduct = req.body;
            const result = await productsCollection.insertOne(newProduct);
            res.status(201).send(result);
        });


        app.get('/products', async (req, res) => {
            const result = await productsCollection.find().toArray();
            res.send(result);
        })
        app.get("/products/:id", async (req, res) => {
            let id = req.params.id;
            let query = { _id: new ObjectId(id) }
            let result = await productsCollection.findOne(query);
            console.log(query._id, result);
            res.send(result)
        })


        // DELETE Product
        app.delete("/products/:id", async (req, res) => {
            const id = req.params.id;
            const result = await productsCollection.deleteOne({ _id: new ObjectId(id) });
            res.send(result);
        });

        // UPDATE Product
        app.put("/products/:id", async (req, res) => {
            const id = req.params.id;
            const updatedData = req.body;

            const result = await productsCollection.updateOne(
                { _id: new ObjectId(id) },
                { $set: updatedData }
            );
            res.send(result);
        });



        //User Collection 
        app.post("/users", async (req, res) => {
            const user = req.body;
            const query = { email: user.email };
            const existingUser = await userCollection.findOne(query);
            if (existingUser) {
                return res.send({ message: "user already exists", insertedId: null });
            }
            const result = await userCollection.insertOne(user);
            res.send(result);
        });
        app.get("/users", async (req, res) => {
            let { name, email } = req.query;
            try {
                let query = {};
                if (name) {
                    query.name = { $regex: name, $options: 'i' };
                }
                if (email) {
                    query.email = { $regex: email, $options: 'i' };
                }
                let users = await userCollection.find(query).toArray();
                res.send(users);
            } catch (error) {
                res.status(500).send({ message: 'Error fetching users', error });
            }
        });
        app.get("/users/:id", async (req, res) => {
            let id = req.params.id;
            let query = { _id: new ObjectId(id) }
            let result = await userCollection.findOne(query);
            res.send(result);
        });
        app.delete('/users/:id', async (req, res) => {
            let id = req.params.id;
            let query = { _id: new ObjectId(id) }
            let result = await userCollection.deleteOne(query);
            res.send(result)
        })

        // Get role of a user by email (no JWT required)
        // Get only role of a user by email (no JWT required)
        app.get('/users/role/:email', async (req, res) => {
            const email = req.params.email;

            try {
                const user = await userCollection.findOne({ email: email });

                if (!user) {
                    return res.status(404).send({ message: 'User not found' });
                }

                // শুধু role return
                res.send({ role: user.role || null });
            } catch (error) {
                res.status(500).send({ message: 'Error fetching user role', error });
            }
        });

        app.patch("/users/role/:id", async (req, res) => {
            let id = req.params.id;
            let { role } = req.body;
            if (!['admin', 'user'].includes(role)) {
                return res.status(400).send({ message: 'Invalid role. Must be "admin", "student", or "tutor".' });
            }

            let filter = { _id: new ObjectId(id) };
            let updatedRole = {
                $set: {
                    role: role,
                },
            };
            console.log(updatedRole);
            try {
                let result = await userCollection.updateOne(filter, updatedRole);
                if (result.modifiedCount === 0) {
                    return res.status(404).send({ message: 'User not found or role was not updated.' });
                }
                res.send({ message: 'User role updated successfully', result });
            } catch (error) {
                res.status(500).send({ message: 'Error updating user role', error });
            }
        });



        // Send a ping to confirm a successful connection
        await client.db("admin").command({ ping: 1 });
        console.log("Pinged your deployment. You successfully connected to MongoDB!");
    } finally {
        // Ensures that the client will close when you finish/error
        // await client.close();
    }
}
run().catch(console.dir);


app.get('/', (req, res) => {
    res.send('Favorite Shop Running')
})

app.listen(port, () => {
    console.log(`Favorite Shop is sitting on port ${port}`);
})
